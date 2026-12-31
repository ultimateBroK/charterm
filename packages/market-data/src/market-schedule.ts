/**
 * Symbol Market Schedule & Trading Hours Engine
 *
 * Provides symbol-specific market profiles, trading sessions, daily maintenance breaks,
 * weekend closures, and exchange holiday calendars for:
 * - Forex 24/5 (Interbank: Sun 17:00 NY to Fri 17:00 NY)
 * - Metals 23/5 (CME/COMEX: Sun 18:00 NY to Fri 17:00 NY, daily break 17:00-18:00 NY)
 * - Crypto 24/7/365 (continuous trading, 0 breaks, 0 holidays)
 * - Commodities 23/5 (Energy/Oil: Sun 18:00 NY to Fri 17:00 NY, daily break 17:00-18:00 NY)
 * - US Indices 23/5 (CME Globex: Sun 18:00 NY to Fri 17:00 NY, daily break 17:00-18:00 NY)
 * - European Indices (GER40 02:15-22:00 CET, UK100 01:00-21:00 London)
 * - Asian Indices (JPN225 Nikkei CME 23/5)
 * - Currency Indices (USIDX 23/5 ICE schedule)
 */

import {
  resolveForexSymbol,
  FOREX_PAIRS,
  isCryptoSymbol,
  getDynamicInstrumentMeta,
} from "./instruments";

export type AssetClass =
  | "crypto"
  | "metals"
  | "forex"
  | "commodities"
  | "indices_us"
  | "indices_eu"
  | "indices_asia"
  | "index_currency";

export type MarketStatusKind =
  | "open"
  | "holiday_early_close"
  | "weekend_closed"
  | "daily_break"
  | "holiday_closed"
  | "off_hours";

export function isPerp247Source(source?: string | null): boolean {
  if (!source) return false;
  const s = source.trim().toLowerCase();
  return s === "propr" || s === "propr-ws";
}

export interface SymbolMarketProfile {
  symbol: string;
  assetClass: AssetClass;
  name: string;
  exchange: string;
  timezone: string;
  isContinuous247?: boolean;
  descriptionVi: string;
  descriptionEn: string;
  scheduleSummaryVi: string;
  scheduleSummaryEn: string;
}

export interface SymbolMarketStatusDetail {
  symbol: string;
  isClosed: boolean;
  status: MarketStatusKind;
  reason: string | null;
  localeReason: { vi: string | null; en: string | null };
  exchange: string;
  timezone: string;
  assetClass: AssetClass;
  countdown: {
    targetTimeIso: string;
    targetTimestampSec: number;
    formattedVi: string;
    formattedEn: string;
    type: "reopen" | "close";
    timeVN: string;
    timeExchange: string;
  } | null;
  currentTimeVN: string;
  currentTimeExchange: string;
  currentTimeUTC: string;
}

export interface ScheduleSegment {
  startMin: number; // 0 to 1440
  endMin: number; // 0 to 1440
  status: MarketStatusKind;
  labelVi: string;
  labelEn: string;
  exchangeTimeRange: string;
  targetTimeRange: string;
}

export interface DaySchedule {
  dayOfWeek: number; // 1 = Monday ... 7 = Sunday
  date?: string; // YYYY-MM-DD in target timezone
  dayNameVi: string;
  dayNameEn: string;
  shortNameVi: string;
  shortNameEn: string;
  segments: ScheduleSegment[];
  isToday: boolean;
}

export interface SymbolHoliday {
  date: string; // YYYY-MM-DD
  nameVi: string;
  nameEn: string;
  status: "closed" | "early_close";
  exchange: string;
  daysAway: number;
  isPast: boolean;
  isToday: boolean;
}

export interface MarketBreakBox {
  id: string;
  top: number;
  bottom: number;
  startTime: number;
  endTime: number;
  color: string;
  borderColor?: string;
  borderWidth?: number;
  dashed?: boolean;
  kind: "session";
  /** Specialized session sub-kind */
  subKind?: "weekend_separator" | "live_halt" | "daily_break" | "holiday_separator";
  /** True if this is a vertical period separator rather than a filled wide box */
  isSeparator?: boolean;
  /** True if this is a live weekend/holiday halt projection extending into future space */
  isLiveHalt?: boolean;
  /** Calculated price gap between Friday close and Monday open (in points/pips) */
  gapPips?: number;
  /** Gap direction */
  gapDirection?: "up" | "down" | "flat";
  /** Formatted gap text (e.g. "+12.4 pips", "-35.0 pts") */
  gapText?: string;
  /** Next reopen time string for HUD card (e.g. "05:00 Thứ Hai") */
  reopenTimeStr?: string;
  sessionTag: string;
  label?: string;
  labelColor?: string;
  labelAlign?: "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right" | "center";
}

// Holiday calendars (2026-2027)

interface RawHoliday {
  date: string;
  nameVi: string;
  nameEn: string;
  status?: "closed" | "early_close";
  /** Exchange-local minute of day when Metals/Energy halt early (e.g. 14*60+30 = 14:30 NY) */
  earlyCloseMin?: number;
  /** Exchange-local minute of day when US Equity Indices / JPN225 / USIDX halt early (e.g. 13*60 = 13:00 NY) */
  equityEarlyCloseMin?: number;
  /** Exchange-local minute of day when trading reopens same evening (e.g. 18*60 = 18:00 NY) */
  reopenMin?: number;
}

/** CME Holidays (Metals, US Indices, Energy, JPN225) — reflects real CME Globex full closures vs early-close schedules */
const CME_HOLIDAYS: RawHoliday[] = [
  // 2026
  { date: "2026-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day", status: "closed" },
  { date: "2026-01-19", nameVi: "Ngày Martin Luther King Jr.", nameEn: "Martin Luther King Jr. Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2026-02-16", nameVi: "Ngày Tổng Thống", nameEn: "Presidents' Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2026-04-03", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday", status: "closed" },
  { date: "2026-05-25", nameVi: "Lễ Tưởng Niệm (Memorial Day)", nameEn: "Memorial Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2026-06-19", nameVi: "Ngày Juneteenth", nameEn: "Juneteenth", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60 },
  { date: "2026-07-03", nameVi: "Quốc Khánh Mỹ (nghỉ bù)", nameEn: "Independence Day (observed)", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60 },
  { date: "2026-09-07", nameVi: "Lễ Lao Động", nameEn: "Labor Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2026-11-26", nameVi: "Lễ Tạ Ơn (Thanksgiving)", nameEn: "Thanksgiving Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2026-11-27", nameVi: "Sau Lễ Tạ Ơn (Đóng sớm)", nameEn: "Day After Thanksgiving", status: "early_close", earlyCloseMin: 14 * 60 + 45, equityEarlyCloseMin: 13 * 60 + 15 },
  { date: "2026-12-25", nameVi: "Lễ Giáng Sinh", nameEn: "Christmas Day", status: "closed" },
  // 2027
  { date: "2027-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day", status: "closed" },
  { date: "2027-01-18", nameVi: "Ngày Martin Luther King Jr.", nameEn: "MLK Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2027-02-15", nameVi: "Ngày Tổng Thống", nameEn: "Presidents' Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2027-03-26", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday", status: "closed" },
  { date: "2027-05-31", nameVi: "Lễ Tưởng Niệm", nameEn: "Memorial Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2027-06-18", nameVi: "Ngày Juneteenth (nghỉ bù)", nameEn: "Juneteenth (observed)", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60 },
  { date: "2027-07-05", nameVi: "Quốc Khánh Mỹ (nghỉ bù)", nameEn: "Independence Day (observed)", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2027-09-06", nameVi: "Lễ Lao Động", nameEn: "Labor Day", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2027-11-25", nameVi: "Lễ Tạ Ơn", nameEn: "Thanksgiving", status: "early_close", earlyCloseMin: 14 * 60 + 30, equityEarlyCloseMin: 13 * 60, reopenMin: 18 * 60 },
  { date: "2027-11-26", nameVi: "Sau Lễ Tạ Ơn (Đóng sớm)", nameEn: "Day After Thanksgiving", status: "early_close", earlyCloseMin: 14 * 60 + 45, equityEarlyCloseMin: 13 * 60 + 15 },
  { date: "2027-12-24", nameVi: "Lễ Giáng Sinh (nghỉ bù)", nameEn: "Christmas Day (observed)", status: "closed" },
];

/** Forex Global Interbank Holidays (only New Year & Christmas are full-day closures; US/UK holidays are thin-liquidity notices) */
const FOREX_GLOBAL_HOLIDAYS: RawHoliday[] = [
  { date: "2026-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day", status: "closed" },
  { date: "2026-01-19", nameVi: "Ngày Martin Luther King Jr.", nameEn: "Martin Luther King Jr. Day", status: "early_close" },
  { date: "2026-02-16", nameVi: "Ngày Tổng Thống", nameEn: "Presidents' Day", status: "early_close" },
  { date: "2026-04-03", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday", status: "early_close" },
  { date: "2026-04-06", nameVi: "Thứ Hai Phục Sinh", nameEn: "Easter Monday", status: "early_close" },
  { date: "2026-05-04", nameVi: "Nghỉ Lễ Ngân Hàng Anh", nameEn: "Early May Bank Holiday", status: "early_close" },
  { date: "2026-05-25", nameVi: "Lễ Tưởng Niệm (US/UK)", nameEn: "Memorial Day / UK Spring Bank", status: "early_close" },
  { date: "2026-06-19", nameVi: "Ngày Juneteenth", nameEn: "Juneteenth", status: "early_close" },
  { date: "2026-07-03", nameVi: "Quốc Khánh Mỹ (nghỉ bù)", nameEn: "Independence Day (observed)", status: "early_close" },
  { date: "2026-08-31", nameVi: "Nghỉ Lễ Mùa Hè Anh", nameEn: "UK Summer Bank Holiday", status: "early_close" },
  { date: "2026-09-07", nameVi: "Lễ Lao Động Mỹ", nameEn: "US Labor Day", status: "early_close" },
  { date: "2026-11-26", nameVi: "Lễ Tạ Ơn (Thanksgiving)", nameEn: "Thanksgiving Day", status: "early_close" },
  { date: "2026-12-25", nameVi: "Lễ Giáng Sinh", nameEn: "Christmas Day", status: "closed" },
  { date: "2027-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day", status: "closed" },
  { date: "2027-01-18", nameVi: "Ngày MLK", nameEn: "MLK Day", status: "early_close" },
  { date: "2027-02-15", nameVi: "Ngày Tổng Thống", nameEn: "Presidents' Day", status: "early_close" },
  { date: "2027-03-26", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday", status: "early_close" },
  { date: "2027-03-29", nameVi: "Thứ Hai Phục Sinh", nameEn: "Easter Monday", status: "early_close" },
  { date: "2027-05-03", nameVi: "Nghỉ Lễ Ngân Hàng Anh", nameEn: "Early May Bank Holiday", status: "early_close" },
  { date: "2027-05-31", nameVi: "Lễ Tưởng Niệm (US/UK)", nameEn: "Memorial Day / UK Spring Bank", status: "early_close" },
  { date: "2027-06-18", nameVi: "Ngày Juneteenth (nghỉ bù)", nameEn: "Juneteenth (observed)", status: "early_close" },
  { date: "2027-07-05", nameVi: "Quốc Khánh Mỹ (nghỉ bù)", nameEn: "Independence Day (observed)", status: "early_close" },
  { date: "2027-08-30", nameVi: "Nghỉ Lễ Mùa Hè Anh", nameEn: "UK Summer Bank Holiday", status: "early_close" },
  { date: "2027-09-06", nameVi: "Lễ Lao Động Mỹ", nameEn: "US Labor Day", status: "early_close" },
  { date: "2027-11-25", nameVi: "Lễ Tạ Ơn", nameEn: "Thanksgiving", status: "early_close" },
  { date: "2027-12-24", nameVi: "Lễ Giáng Sinh (nghỉ bù)", nameEn: "Christmas Day (observed)", status: "closed" },
  { date: "2027-12-25", nameVi: "Lễ Giáng Sinh", nameEn: "Christmas Day", status: "closed" },
];

/** UK LSE Holidays (UK100) */
const UK_HOLIDAYS: RawHoliday[] = [
  { date: "2026-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day" },
  { date: "2026-04-03", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday" },
  { date: "2026-04-06", nameVi: "Thứ Hai Phục Sinh", nameEn: "Easter Monday" },
  { date: "2026-05-04", nameVi: "Nghỉ Lễ Ngân Hàng Đầu Tháng 5", nameEn: "Early May Bank Holiday" },
  { date: "2026-05-25", nameVi: "Nghỉ Lễ Ngân Hàng Mùa Xuân", nameEn: "Spring Bank Holiday" },
  { date: "2026-08-31", nameVi: "Nghỉ Lễ Ngân Hàng Mùa Hè", nameEn: "Summer Bank Holiday" },
  { date: "2026-12-25", nameVi: "Lễ Giáng Sinh", nameEn: "Christmas Day" },
  { date: "2026-12-28", nameVi: "Ngày Tặng Quà (Boxing Day nghỉ bù)", nameEn: "Boxing Day (observed)" },
  // 2027
  { date: "2027-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day" },
  { date: "2027-03-26", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday" },
  { date: "2027-03-29", nameVi: "Thứ Hai Phục Sinh", nameEn: "Easter Monday" },
  { date: "2027-05-03", nameVi: "Nghỉ Lễ Đầu Tháng 5", nameEn: "Early May Bank Holiday" },
  { date: "2027-05-31", nameVi: "Nghỉ Lễ Mùa Xuân", nameEn: "Spring Bank Holiday" },
  { date: "2027-08-30", nameVi: "Nghỉ Lễ Mùa Hè", nameEn: "Summer Bank Holiday" },
  { date: "2027-12-27", nameVi: "Lễ Giáng Sinh (nghỉ bù)", nameEn: "Christmas Day (observed)" },
  { date: "2027-12-28", nameVi: "Ngày Tặng Quà (Boxing Day)", nameEn: "Boxing Day" },
];

/** German / Eurex Holidays (GER40) */
const GER_HOLIDAYS: RawHoliday[] = [
  { date: "2026-01-01", nameVi: "Tết Dương Lịch (Neujahr)", nameEn: "New Year's Day" },
  { date: "2026-04-03", nameVi: "Thứ Sáu Tốt Lành (Karfreitag)", nameEn: "Good Friday" },
  { date: "2026-04-06", nameVi: "Thứ Hai Phục Sinh (Ostermontag)", nameEn: "Easter Monday" },
  { date: "2026-05-01", nameVi: "Ngày Quốc Tế Lao Động", nameEn: "Labour Day" },
  { date: "2026-12-25", nameVi: "Lễ Giáng Sinh (1. Weihnachtstag)", nameEn: "Christmas Day" },
  { date: "2026-12-26", nameVi: "Ngày Giáng Sinh Thứ Hai (2. Weihnachtstag)", nameEn: "Boxing Day" },
  // 2027
  { date: "2027-01-01", nameVi: "Tết Dương Lịch", nameEn: "New Year's Day" },
  { date: "2027-03-26", nameVi: "Thứ Sáu Tốt Lành", nameEn: "Good Friday" },
  { date: "2027-03-29", nameVi: "Thứ Hai Phục Sinh", nameEn: "Easter Monday" },
  { date: "2027-05-01", nameVi: "Ngày Quốc Tế Lao Động", nameEn: "Labour Day" },
  { date: "2027-12-24", nameVi: "Đêm Giáng Sinh (Heiligabend)", nameEn: "Christmas Eve" },
  { date: "2027-12-31", nameVi: "Giao Thừa (Silvester)", nameEn: "New Year's Eve" },
];

// Symbol classification and profiles

function buildBaseSymbolProfile(symbolInput: string): SymbolMarketProfile {
  const rawUpper = symbolInput.trim().toUpperCase();
  const dynMeta = getDynamicInstrumentMeta(rawUpper);
  const resolved =
    dynMeta?.symbol ??
    resolveForexSymbol(symbolInput) ??
    (rawUpper as keyof typeof FOREX_PAIRS);
  const pairInfo = FOREX_PAIRS[resolved as keyof typeof FOREX_PAIRS];
  const label = dynMeta?.label ?? pairInfo?.label ?? resolved;

  // 1. Crypto: 24/7/365
  if (resolved === "BTCUSD" || resolved === "ETHUSD" || isCryptoSymbol(resolved)) {
    return {
      symbol: resolved,
      assetClass: "crypto",
      name: label,
      exchange: "Crypto Spot / Derivatives",
      timezone: "UTC",
      isContinuous247: true,
      descriptionVi: "Thị trường tiền mã hóa phi tập trung hoạt động liên tục 24/7/365, không nghỉ cuối tuần và không nghỉ lễ.",
      descriptionEn: "Decentralized crypto market trading 24/7/365 continuously without weekend or holiday halts.",
      scheduleSummaryVi: "Giao dịch 24/7/365 không ngừng nghỉ",
      scheduleSummaryEn: "Continuous trading 24/7/365",
    };
  }

  // 2. Metals: CME Globex / COMEX (23/5)
  if (resolved === "XAUUSD" || resolved === "XAGUSD") {
    return {
      symbol: resolved,
      assetClass: "metals",
      name: label,
      exchange: "CME / COMEX (New York)",
      timezone: "America/New_York",
      descriptionVi: "Kim loại quý CME: Giao dịch 23/5, mở cửa 18:00 CN đến 17:00 T6 ET. Nghỉ bảo trì 17:00-18:00 ET từ T2-T5.",
      descriptionEn: "Precious Metals on CME Globex: 23/5 trading, opens Sun 18:00 ET to Fri 17:00 ET. Daily halt 17:00-18:00 ET Mon-Thu.",
      scheduleSummaryVi: "23/5: Mở 18:00 CN - Đóng 17:00 T6 ET (Bảo trì 17:00-18:00 ET)",
      scheduleSummaryEn: "23/5: Sun 18:00 to Fri 17:00 ET (Daily break 17:00-18:00 ET)",
    };
  }

  // 3. Commodities: Oil (23/5)
  if (resolved === "XTIUSD" || resolved === "XBRUSD") {
    return {
      symbol: resolved,
      assetClass: "commodities",
      name: label,
      exchange: resolved === "XTIUSD" ? "NYMEX (WTI Crude)" : "ICE / CME (Brent Crude)",
      timezone: "America/New_York",
      descriptionVi: "Năng lượng & Dầu thô: Giao dịch 23/5, mở cửa 18:00 CN đến 17:00 T6 ET. Nghỉ bảo trì 17:00-18:00 ET từ T2-T5.",
      descriptionEn: "Crude Oil Energy: 23/5 trading, opens Sun 18:00 ET to Fri 17:00 ET. Daily maintenance halt 17:00-18:00 ET Mon-Thu.",
      scheduleSummaryVi: "23/5: Mở 18:00 CN - Đóng 17:00 T6 ET (Bảo trì 17:00-18:00 ET)",
      scheduleSummaryEn: "23/5: Sun 18:00 to Fri 17:00 ET (Daily break 17:00-18:00 ET)",
    };
  }

  // 4. US Indices: CME Globex (23/5)
  if (resolved === "NAS100" || resolved === "XYZ100" || resolved === "US30" || resolved === "US500") {
    return {
      symbol: resolved,
      assetClass: "indices_us",
      name: label,
      exchange: "CME Globex (Chicago / New York)",
      timezone: "America/New_York",
      descriptionVi: "Chỉ số chứng khoán Mỹ CME Globex: Giao dịch 23/5 từ 18:00 CN đến 17:00 T6 ET. Nghỉ kỹ thuật 17:00-18:00 ET.",
      descriptionEn: "US Equity Index Futures on CME Globex: 23/5 trading from Sun 18:00 to Fri 17:00 ET. Daily break 17:00-18:00 ET.",
      scheduleSummaryVi: "23/5: Mở 18:00 CN - Đóng 17:00 T6 ET (Bảo trì 17:00-18:00 ET)",
      scheduleSummaryEn: "23/5: Sun 18:00 to Fri 17:00 ET (Daily break 17:00-18:00 ET)",
    };
  }

  // 5. European Indices: GER40 (Germany / Eurex)
  if (resolved === "GER40") {
    return {
      symbol: resolved,
      assetClass: "indices_eu",
      name: label,
      exchange: "Eurex / XETRA (Frankfurt)",
      timezone: "Europe/Berlin",
      descriptionVi: "Chỉ số DAX 40 Đức: Phiên CFD mở cửa 02:15 - 22:00 CET (T2-T6). Nghỉ đêm 22:00-02:15 CET và đóng cửa cuối tuần từ 22:00 T6 đến 02:15 T2 CET.",
      descriptionEn: "German DAX 40: CFD trading hours 02:15 - 22:00 CET (Mon-Fri). Overnight off-hours 22:00-02:15 CET and weekend close Fri 22:00 to Mon 02:15 CET.",
      scheduleSummaryVi: "T2-T6 02:15 - 22:00 CET (Nghỉ đêm 22:00 - 02:15 CET)",
      scheduleSummaryEn: "Mon-Fri 02:15 - 22:00 CET (Overnight break 22:00 - 02:15 CET)",
    };
  }

  // 6. European Indices: UK100 (London / LSE)
  if (resolved === "UK100") {
    return {
      symbol: resolved,
      assetClass: "indices_eu",
      name: label,
      exchange: "LSE / ICE Europe (London)",
      timezone: "Europe/London",
      descriptionVi: "Chỉ số FTSE 100 Anh: Phiên CFD mở cửa 01:00 - 21:00 London (T2-T6). Nghỉ ngoài phiên 21:00-01:00 và đóng cửa cuối tuần từ 21:00 T6 đến 01:00 T2 London.",
      descriptionEn: "UK FTSE 100: CFD trading hours 01:00 - 21:00 London (Mon-Fri). Off-hours 21:00-01:00 and weekend close Fri 21:00 to Mon 01:00 London.",
      scheduleSummaryVi: "T2-T6 01:00 - 21:00 London (Nghỉ đêm 21:00 - 01:00 London)",
      scheduleSummaryEn: "Mon-Fri 01:00 - 21:00 London (Overnight break 21:00 - 01:00 London)",
    };
  }

  // 7. Asian Indices: JPN225 (Nikkei)
  if (resolved === "JPN225") {
    return {
      symbol: resolved,
      assetClass: "indices_asia",
      name: label,
      exchange: "CME Globex Nikkei (New York / Osaka)",
      timezone: "America/New_York",
      descriptionVi: "Chỉ số Nikkei 225 Nhật: Giao dịch 23/5 CME Nikkei mở cửa 18:00 CN đến 17:00 T6 ET. Nghỉ kỹ thuật 17:00-18:00 ET.",
      descriptionEn: "Nikkei 225 Futures on CME: 23/5 trading Sun 18:00 to Fri 17:00 ET. Daily break 17:00-18:00 ET.",
      scheduleSummaryVi: "23/5: Mở 18:00 CN - Đóng 17:00 T6 ET (Bảo trì 17:00-18:00 ET)",
      scheduleSummaryEn: "23/5: Sun 18:00 to Fri 17:00 ET (Daily break 17:00-18:00 ET)",
    };
  }

  // 8. Currency Index: USIDX (US Dollar Index / DXY)
  if (resolved === "USIDX") {
    return {
      symbol: resolved,
      assetClass: "index_currency",
      name: label,
      exchange: "ICE Futures US (New York)",
      timezone: "America/New_York",
      descriptionVi: "Chỉ số US Dollar Index (DXY): Giao dịch 23/5 từ 18:00 CN đến 17:00 T6 ET. Nghỉ bảo trì 17:00-18:00 ET từ T2-T5.",
      descriptionEn: "US Dollar Index (DXY) ICE Futures: 23/5 trading from Sun 18:00 to Fri 17:00 ET. Daily halt 17:00-18:00 ET Mon-Thu.",
      scheduleSummaryVi: "23/5: Mở 18:00 CN - Đóng 17:00 T6 ET (Bảo trì 17:00-18:00 ET)",
      scheduleSummaryEn: "23/5: Sun 18:00 to Fri 17:00 ET (Daily break 17:00-18:00 ET)",
    };
  }

  // 9. Standard Forex 24/5 (Interbank)
  return {
    symbol: resolved,
    assetClass: "forex",
    name: label,
    exchange: "Global Interbank Forex",
    timezone: "America/New_York",
    descriptionVi: "Thị trường Ngoại hối Liên ngân hàng 24/5: Mở cửa 17:00 CN (giờ New York) và đóng cửa 17:00 T6 (giờ New York). Không nghỉ giữa ngày.",
    descriptionEn: "24/5 Global Interbank Forex: Opens Sun 17:00 NY and closes Fri 17:00 NY. Continuous trading without daily breaks.",
    scheduleSummaryVi: "24/5 liên tục: Mở 17:00 CN - Đóng 17:00 T6 New York",
    scheduleSummaryEn: "24/5 continuous: Sun 17:00 to Fri 17:00 New York",
  };
}

export function getSymbolProfile(
  symbolInput: string,
  source?: string | null,
): SymbolMarketProfile {
  const base = buildBaseSymbolProfile(symbolInput);
  if (isPerp247Source(source)) {
    return {
      ...base,
      exchange: "Propr (Hyperliquid Perp 24/7)",
      timezone: "UTC",
      isContinuous247: true,
      descriptionVi:
        "Hợp đồng tương lai vĩnh cửu (Perp) trên Hyperliquid HIP-3 giao dịch liên tục 24/7/365. Khi sàn truyền thống đóng cửa cuối tuần/ngày lễ, giá chuyển sang định giá nội bộ (Internal Pricing).",
      descriptionEn:
        "Hyperliquid HIP-3 perpetual futures trade continuously 24/7/365. During traditional market closures/weekends, pricing switches to internal order-book EMA discovery.",
      scheduleSummaryVi: "Perp 24/7/365, không đóng cửa (Internal Pricing cuối tuần)",
      scheduleSummaryEn: "Perp 24/7/365, always open (Internal weekend pricing)",
    };
  }
  return base;
}

// Timezone and date extraction

interface ParsedTzTime {
  weekdayShort: "Sun" | "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";
  isoDay: number; // 1 = Monday ... 7 = Sunday
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  minuteOfDay: number; // 0 to 1439
  minuteOfWeek: number; // 0 to 10079
  dateKey: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
}

const SHORT_TO_ISO_DAY: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};
const formattersByTz = new Map<string, Intl.DateTimeFormat>();

function getTzFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formattersByTz.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    formattersByTz.set(timeZone, f);
  }
  return f;
}

function parseTimeInTz(date: Date, timeZone: string): ParsedTzTime {
  const formatter = getTzFormatter(timeZone);

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const weekdayShort = (map.weekday ?? "Mon") as ParsedTzTime["weekdayShort"];
  const isoDay = SHORT_TO_ISO_DAY[weekdayShort] ?? 1;
  const year = parseInt(map.year ?? "1970", 10);
  const month = parseInt(map.month ?? "1", 10);
  const day = parseInt(map.day ?? "1", 10);
  const rawHour = parseInt(map.hour ?? "0", 10);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = parseInt(map.minute ?? "0", 10);
  const second = parseInt(map.second ?? "0", 10);
  const minuteOfDay = hour * 60 + minute;
  const minuteOfWeek = (isoDay - 1) * 1440 + minuteOfDay;

  const mm = month < 10 ? `0${month}` : `${month}`;
  const dd = day < 10 ? `0${day}` : `${day}`;
  const hh = hour < 10 ? `0${hour}` : `${hour}`;
  const minStr = minute < 10 ? `0${minute}` : `${minute}`;

  return {
    weekdayShort,
    isoDay,
    year,
    month,
    day,
    hour,
    minute,
    second,
    minuteOfDay,
    minuteOfWeek,
    dateKey: `${year}-${mm}-${dd}`,
    timeStr: `${hh}:${minStr}`,
  };
}

// Holiday lookup

function getHolidaysForAssetClass(assetClass: AssetClass, symbol: string): RawHoliday[] {
  if (assetClass === "crypto") return [];
  if (assetClass === "forex") return FOREX_GLOBAL_HOLIDAYS;
  if (symbol === "GER40") return GER_HOLIDAYS;
  if (symbol === "UK100") return UK_HOLIDAYS;
  // CME, NYMEX, ICE, TSE/CME
  return CME_HOLIDAYS;
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map((n) => parseInt(n, 10));
  const next = new Date(Date.UTC(y, m - 1, d + days));
  const ny = next.getUTCFullYear();
  const nm = next.getUTCMonth() + 1;
  const nd = next.getUTCDate();
  return `${ny}-${nm < 10 ? `0${nm}` : nm}-${nd < 10 ? `0${nd}` : nd}`;
}

function findHoliday(symbol: string, dateKey: string): RawHoliday | null {
  const profile = getSymbolProfile(symbol);
  const list = getHolidaysForAssetClass(profile.assetClass, profile.symbol);
  return list.find((h) => h.date === dateKey) ?? null;
}

// Status evaluation

export function isSymbolMarketClosed(
  symbolInput: string,
  at: Date | number = new Date(),
  source?: string | null,
): {
  isClosed: boolean;
  status: MarketStatusKind;
  reason: string | null;
  localeReason: { vi: string | null; en: string | null };
} {
  const date = typeof at === "number" ? new Date(at) : at;
  const profile = getSymbolProfile(symbolInput, source);

  // 1. Crypto & 24/7 Perp venues (Propr / Hyperliquid HIP-3) are always open
  if (profile.isContinuous247 || profile.assetClass === "crypto" || isPerp247Source(source)) {
    return {
      isClosed: false,
      status: "open",
      reason: null,
      localeReason: { vi: null, en: null },
    };
  }

  // Parse exchange local time
  const t = parseTimeInTz(date, profile.timezone);
  const day = t.isoDay; // 1 = Mon ... 5 = Fri, 6 = Sat, 7 = Sun
  const m = t.minuteOfDay;

  // 2. Weekend rules take precedence so Sat/Sun or Fri >= close never evaluate as open
  if (profile.assetClass === "forex") {
    if (day === 5 && m >= 1020) {
      const vi = "Tối Thứ Sáu: Thị trường Forex đóng cửa nghỉ cuối tuần (17:00 New York)";
      const en = "Friday evening: Forex market closed for weekend (17:00 NY)";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 6) {
      const vi = "Thứ Bảy: Thị trường Forex đóng cửa nghỉ cuối tuần";
      const en = "Saturday: Forex market closed for weekend";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 7 && m < 1020) {
      const vi = "Chủ Nhật: Thị trường Forex chưa mở cửa (Mở lúc 17:00 New York)";
      const en = "Sunday: Forex market closed (Opens at 17:00 NY)";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
  } else if (
    profile.assetClass === "metals" ||
    profile.assetClass === "commodities" ||
    profile.assetClass === "indices_us" ||
    profile.assetClass === "indices_asia" ||
    profile.assetClass === "index_currency"
  ) {
    if (day === 5 && m >= 1020) {
      const vi = `Tối Thứ Sáu: ${profile.name} đóng cửa nghỉ cuối tuần (17:00 New York)`;
      const en = `Friday evening: ${profile.name} closed for weekend (17:00 NY)`;
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 6) {
      const vi = `Thứ Bảy: ${profile.name} đóng cửa nghỉ cuối tuần`;
      const en = `Saturday: ${profile.name} closed for weekend`;
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 7 && m < 1080) {
      const vi = `Chủ Nhật: ${profile.name} chưa mở cửa (Mở lúc 18:00 New York)`;
      const en = `Sunday: ${profile.name} closed (Opens at 18:00 NY)`;
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
  } else if (profile.symbol === "GER40") {
    if (day === 5 && m >= 1320) {
      const vi = "Tối Thứ Sáu: GER40 đóng cửa nghỉ cuối tuần (22:00 Frankfurt)";
      const en = "Friday evening: GER40 closed for weekend (22:00 Frankfurt)";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 6 || day === 7) {
      const vi = "Cuối Tuần: GER40 đóng cửa nghỉ cuối tuần";
      const en = "Weekend: GER40 closed for weekend";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 1 && m < 135) {
      const vi = "Sáng Thứ Hai: GER40 chưa mở cửa phiên tuần mới (02:15 Frankfurt)";
      const en = "Monday morning: GER40 closed before weekly open (02:15 Frankfurt)";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
  } else if (profile.symbol === "UK100") {
    if (day === 5 && m >= 1260) {
      const vi = "Tối Thứ Sáu: UK100 đóng cửa nghỉ cuối tuần (21:00 London)";
      const en = "Friday evening: UK100 closed for weekend (21:00 London)";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 6 || day === 7) {
      const vi = "Cuối Tuần: UK100 đóng cửa nghỉ cuối tuần";
      const en = "Weekend: UK100 closed for weekend";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
    if (day === 1 && m < 60) {
      const vi = "Sáng Thứ Hai: UK100 chưa mở cửa phiên tuần mới (01:00 London)";
      const en = "Monday morning: UK100 closed before weekly open (01:00 London)";
      return { isClosed: true, status: "weekend_closed", reason: vi, localeReason: { vi, en } };
    }
  }

  // 3. Exchange Holiday Check (Full closure vs Early close vs Regional Thin Liquidity)
  const isNySession = profile.timezone === "America/New_York";
  const tradingDateKey =
    isNySession && m >= 1020 ? addDaysToDateKey(t.dateKey, 1) : t.dateKey;
  const holiday = findHoliday(profile.symbol, t.dateKey);
  const nextDayHoliday =
    tradingDateKey !== t.dateKey ? findHoliday(profile.symbol, tradingDateKey) : null;
  if (nextDayHoliday && (nextDayHoliday.status ?? "closed") === "closed") {
    const vi = `Nghỉ Lễ ${tradingDateKey} (${nextDayHoliday.nameVi})`;
    const en = `Market Holiday ${tradingDateKey} (${nextDayHoliday.nameEn})`;
    return {
      isClosed: true,
      status: "holiday_closed",
      reason: vi,
      localeReason: { vi, en },
    };
  }
  if (holiday) {
    const hStatus = holiday.status ?? "closed";
    if (hStatus === "closed") {
      // For NY-session venues, the session evening after rollover belongs to the next trading day.
      const rolloverReopenMin = profile.assetClass === "forex" ? 1020 : 1080;
      if (isNySession && m >= rolloverReopenMin) {
        return { isClosed: false, status: "open", reason: null, localeReason: { vi: null, en: null } };
      }
      const vi = `Nghỉ Lễ ${t.dateKey} (${holiday.nameVi})`;
      const en = `Market Holiday ${t.dateKey} (${holiday.nameEn})`;
      return {
        isClosed: true,
        status: "holiday_closed",
        reason: vi,
        localeReason: { vi, en },
      };
    }

    const isEquityClass =
      profile.assetClass === "indices_us" ||
      profile.assetClass === "indices_asia" ||
      profile.assetClass === "index_currency";
    const cutoffMin = isEquityClass
      ? (holiday.equityEarlyCloseMin ?? holiday.earlyCloseMin)
      : holiday.earlyCloseMin;

    if (cutoffMin === undefined) {
      const vi = `Nghỉ lễ khu vực ${t.dateKey} (${holiday.nameVi}): Thanh khoản mỏng`;
      const en = `Regional Holiday ${t.dateKey} (${holiday.nameEn}): Thin Liquidity`;
      return {
        isClosed: false,
        status: "holiday_early_close",
        reason: vi,
        localeReason: { vi, en },
      };
    }

    const cutoffStr = formatTime(cutoffMin);
    if (m < cutoffMin) {
      const vi = `Lễ ${holiday.nameVi}: Đóng sớm ${cutoffStr} NY (Thanh khoản mỏng)`;
      const en = `${holiday.nameEn}: Early Close ${cutoffStr} NY (Thin Liquidity)`;
      return {
        isClosed: false,
        status: "holiday_early_close",
        reason: vi,
        localeReason: { vi, en },
      };
    }

    if (holiday.reopenMin === undefined || m < holiday.reopenMin) {
      const vi = `Nghỉ Lễ ${t.dateKey} (${holiday.nameVi}): Tạm đóng sớm từ ${cutoffStr} NY`;
      const en = `Market Holiday ${t.dateKey} (${holiday.nameEn}): Early Close Halt (${cutoffStr} NY)`;
      return {
        isClosed: true,
        status: "holiday_closed",
        reason: vi,
        localeReason: { vi, en },
      };
    }
    // Past same-day reopenMin (e.g. >= 18:00 NY): trading has resumed normally
  }

  // 4. Asset-Specific Daily Maintenance & Off-Hours Rules
  if (
    profile.assetClass === "metals" ||
    profile.assetClass === "commodities" ||
    profile.assetClass === "indices_us" ||
    profile.assetClass === "indices_asia" ||
    profile.assetClass === "index_currency"
  ) {
    if (day >= 1 && day <= 4 && m >= 1020 && m < 1080) {
      const vi = "Nghỉ bảo trì kỹ thuật giữa ngày (17:00 - 18:00 New York)";
      const en = "Daily maintenance break (17:00 - 18:00 New York)";
      return { isClosed: true, status: "daily_break", reason: vi, localeReason: { vi, en } };
    }
    return { isClosed: false, status: "open", reason: null, localeReason: { vi: null, en: null } };
  }

  if (profile.symbol === "GER40") {
    if (day >= 2 && day <= 5 && m < 135) {
      const vi = "Nghỉ qua đêm giữa các phiên (Đóng 22:00 - Mở 02:15 Frankfurt)";
      const en = "Overnight daily break (Closed 22:00 - Opens 02:15 Frankfurt)";
      return { isClosed: true, status: "daily_break", reason: vi, localeReason: { vi, en } };
    }
    if (day >= 1 && day <= 4 && m >= 1320) {
      const vi = "Nghỉ qua đêm giữa các phiên (Đóng 22:00 - Mở 02:15 Frankfurt)";
      const en = "Overnight daily break (Closed 22:00 - Opens 02:15 Frankfurt)";
      return { isClosed: true, status: "daily_break", reason: vi, localeReason: { vi, en } };
    }
    return { isClosed: false, status: "open", reason: null, localeReason: { vi: null, en: null } };
  }

  if (profile.symbol === "UK100") {
    if (day >= 2 && day <= 5 && m < 60) {
      const vi = "Nghỉ ngoài phiên qua đêm (Đóng 21:00 - Mở 01:00 London)";
      const en = "Overnight off-hours break (Closed 21:00 - Opens 01:00 London)";
      return { isClosed: true, status: "daily_break", reason: vi, localeReason: { vi, en } };
    }
    if (day >= 1 && day <= 4 && m >= 1260) {
      const vi = "Nghỉ ngoài phiên qua đêm (Đóng 21:00 - Mở 01:00 London)";
      const en = "Overnight off-hours break (Closed 21:00 - Opens 01:00 London)";
      return { isClosed: true, status: "daily_break", reason: vi, localeReason: { vi, en } };
    }
    return { isClosed: false, status: "open", reason: null, localeReason: { vi: null, en: null } };
  }

  return { isClosed: false, status: "open", reason: null, localeReason: { vi: null, en: null } };
}

/**
 * Checks whether the market is hard-closed (weekend, daily maintenance break, or off-hours),
 * excluding scheduled exchange holidays where CFD brokers may continue quoting live prices.
 */
export function isSymbolHardClosed(
  symbolInput: string,
  at: Date | number = new Date(),
  source?: string | null,
): boolean {
  const res = isSymbolMarketClosed(symbolInput, at, source);
  return res.isClosed && res.status !== "holiday_closed";
}

function isCandleIntervalClosedWith(
  barStartMs: number,
  stepMs: number,
  isPointClosed: (atMs: number) => boolean,
): boolean {
  if (!isPointClosed(barStartMs)) {
    return false;
  }
  if (stepMs <= 60_000) {
    return true;
  }

  const barEndProbeMs = barStartMs + stepMs - 60_000;
  if (barEndProbeMs > barStartMs && !isPointClosed(barEndProbeMs)) {
    return false;
  }

  const probeStepMs = stepMs <= 3_600_000 ? 900_000 : 3_600_000;
  for (let probe = barStartMs + probeStepMs; probe < barEndProbeMs; probe += probeStepMs) {
    if (!isPointClosed(probe)) {
      return false;
    }
  }

  return true;
}

/**
 * Checks whether an entire candle interval [barStartMs, barStartMs + stepMs) falls
 * inside closed market hours. Returns false if any portion of the candle overlaps
 * an open trading session (e.g. an H4 22:00 UTC bar whose 23:00-02:00 UTC span is open).
 */
export function isCandleIntervalMarketClosed(
  symbolInput: string,
  barStartMs: number,
  stepMs: number,
  source?: string | null,
): boolean {
  return isCandleIntervalClosedWith(
    barStartMs,
    stepMs,
    (atMs) => isSymbolMarketClosed(symbolInput, atMs, source).isClosed,
  );
}

/**
 * Checks whether an entire candle interval falls inside hard-closed market hours
 * (weekend, daily break, or off-hours), allowing live holiday broker bars through.
 */
export function isCandleIntervalHardClosed(
  symbolInput: string,
  barStartMs: number,
  stepMs: number,
  source?: string | null,
): boolean {
  return isCandleIntervalClosedWith(
    barStartMs,
    stepMs,
    (atMs) => isSymbolHardClosed(symbolInput, atMs, source),
  );
}

// Countdown to next event

function findNextTransition(
  symbol: string,
  fromTime: Date,
  source?: string | null,
): { targetDate: Date; type: "reopen" | "close" } | null {
  const profile = getSymbolProfile(symbol, source);
  if (profile.isContinuous247 || profile.assetClass === "crypto") return null;

  const currentStatus = isSymbolMarketClosed(symbol, fromTime, source);
  const targetType: "reopen" | "close" = currentStatus.isClosed ? "reopen" : "close";

  // Step forward in 5-minute increments up to 8 days, then refine to exact 1-minute boundary
  const startMs = Math.floor(fromTime.getTime() / 60_000) * 60_000;
  const maxMs = startMs + 8 * 86400 * 1000;
  let currMs = startMs + 60 * 1000; // start 1 min later

  const matchesTarget = (d: Date) => {
    const s = isSymbolMarketClosed(symbol, d, source);
    return (targetType === "reopen" && !s.isClosed) || (targetType === "close" && s.isClosed);
  };

  while (currMs < maxMs) {
    if (matchesTarget(new Date(currMs))) {
      // Refine backward to exact minute transition (max 4 steps of 1 minute)
      let exactMs = currMs;
      for (let step = 0; step < 4; step++) {
        const candidate = exactMs - 60_000;
        if (candidate <= startMs || !matchesTarget(new Date(candidate))) break;
        exactMs = candidate;
      }
      return { targetDate: new Date(exactMs), type: targetType };
    }
    currMs += 5 * 60 * 1000;
  }

  return null;
}

function formatDuration(diffMs: number, type: "reopen" | "close"): { vi: string; en: string } {
  if (diffMs <= 0) {
    return {
      vi: type === "reopen" ? "Đang mở cửa ngay bây giờ" : "Đang đóng cửa ngay bây giờ",
      en: type === "reopen" ? "Opening right now" : "Closing right now",
    };
  }

  const totalMin = Math.round(diffMs / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;

  const actionVi = type === "reopen" ? "Mở cửa trở lại sau" : "Đóng cửa sau";
  const actionEn = type === "reopen" ? "Reopens in" : "Closes in";

  if (days > 0) {
    return {
      vi: `${actionVi} ${days} ngày ${hours}h ${mins}m`,
      en: `${actionEn} ${days}d ${hours}h ${mins}m`,
    };
  }
  if (hours > 0) {
    return {
      vi: `${actionVi} ${hours}h ${mins}m`,
      en: `${actionEn} ${hours}h ${mins}m`,
    };
  }
  return {
    vi: `${actionVi} ${mins} phút`,
    en: `${actionEn} ${mins}m`,
  };
}

export function getSymbolMarketStatus(
  symbolInput: string,
  at: Date | number = new Date(),
  locale: "vi" | "en" = "vi",
  source?: string | null,
): SymbolMarketStatusDetail {
  const date = typeof at === "number" ? new Date(at) : at;
  const profile = getSymbolProfile(symbolInput, source);
  const statusRes = isSymbolMarketClosed(symbolInput, date, source);

  const tVN = parseTimeInTz(date, "Asia/Ho_Chi_Minh");
  const tEx = parseTimeInTz(date, profile.timezone);
  const tUTC = parseTimeInTz(date, "UTC");

  let countdown: SymbolMarketStatusDetail["countdown"] = null;
  const nextTrans = findNextTransition(profile.symbol, date, source);

  if (nextTrans) {
    const targetMs = nextTrans.targetDate.getTime();
    const diffMs = targetMs - date.getTime();
    const dur = formatDuration(diffMs, nextTrans.type);

    const targetVN = parseTimeInTz(nextTrans.targetDate, "Asia/Ho_Chi_Minh");
    const targetEx = parseTimeInTz(nextTrans.targetDate, profile.timezone);

    countdown = {
      targetTimeIso: nextTrans.targetDate.toISOString(),
      targetTimestampSec: Math.floor(targetMs / 1000),
      formattedVi: dur.vi,
      formattedEn: dur.en,
      type: nextTrans.type,
      timeVN: `${targetVN.dateKey} ${targetVN.timeStr} (UTC+7)`,
      timeExchange: `${targetEx.dateKey} ${targetEx.timeStr} (${profile.timezone.split("/")[1] ?? "Ex"})`,
    };
  }

  return {
    symbol: profile.symbol,
    isClosed: statusRes.isClosed,
    status: statusRes.status,
    reason: locale === "en" ? statusRes.localeReason.en : statusRes.localeReason.vi,
    localeReason: statusRes.localeReason,
    exchange: profile.exchange,
    timezone: profile.timezone,
    assetClass: profile.assetClass,
    countdown,
    currentTimeVN: `${tVN.dateKey} ${tVN.timeStr}`,
    currentTimeExchange: `${tEx.dateKey} ${tEx.timeStr}`,
    currentTimeUTC: `${tUTC.dateKey} ${tUTC.timeStr}`,
  };
}

// 7-day weekly schedule generator

const DAY_NAMES = [
  { day: 1, vi: "Thứ Hai", en: "Monday", shortVi: "T2", shortEn: "Mon" },
  { day: 2, vi: "Thứ Ba", en: "Tuesday", shortVi: "T3", shortEn: "Tue" },
  { day: 3, vi: "Thứ Tư", en: "Wednesday", shortVi: "T4", shortEn: "Wed" },
  { day: 4, vi: "Thứ Năm", en: "Thursday", shortVi: "T5", shortEn: "Thu" },
  { day: 5, vi: "Thứ Sáu", en: "Friday", shortVi: "T6", shortEn: "Fri" },
  { day: 6, vi: "Thứ Bảy", en: "Saturday", shortVi: "T7", shortEn: "Sat" },
  { day: 7, vi: "Chủ Nhật", en: "Sunday", shortVi: "CN", shortEn: "Sun" },
];

function formatTime(minOfDay: number): string {
  const h = Math.floor(minOfDay / 60);
  const m = minOfDay % 60;
  const hh = h < 10 ? `0${h}` : `${h}`;
  const mm = m < 10 ? `0${m}` : `${m}`;
  return `${hh}:${mm}`;
}

function getSegmentLabels(
  status: MarketStatusKind,
  startMin: number,
  endMin: number,
): { labelVi: string; labelEn: string } {
  const span = `${formatTime(startMin)} - ${formatTime(endMin)}`;
  switch (status) {
    case "open":
      return { labelVi: `Mở cửa giao dịch (${span})`, labelEn: `Market Open (${span})` };
    case "holiday_early_close":
      return { labelVi: `Nghỉ lễ: Đóng sớm (${span})`, labelEn: `Holiday: Early Close (${span})` };
    case "daily_break":
      return { labelVi: `Bảo trì kỹ thuật (${span})`, labelEn: `Daily Maintenance (${span})` };
    case "weekend_closed":
      return { labelVi: `Nghỉ cuối tuần (${span})`, labelEn: `Weekend Closed (${span})` };
    case "holiday_closed":
      return { labelVi: `Nghỉ lễ sàn (${span})`, labelEn: `Holiday Closed (${span})` };
    case "off_hours":
      return { labelVi: `Ngoài phiên (${span})`, labelEn: `Off-hours (${span})` };
  }
}

/**
 * Returns a 7-day schedule (Monday to Sunday) containing contiguous status segments
 * that sum to exactly 1440 minutes per day.
 */
export function getSymbolWeeklySchedule(
  symbolInput: string,
  timezoneMode: "utc7" | "utc" | "exchange" = "utc7",
  at: Date | number = new Date(),
  source?: string | null,
): DaySchedule[] {
  const profile = getSymbolProfile(symbolInput, source);
  const targetTz =
    timezoneMode === "exchange"
      ? profile.timezone
      : timezoneMode === "utc"
        ? "UTC"
        : "Asia/Ho_Chi_Minh";

  const refDate = typeof at === "number" ? new Date(at) : at;
  const currentInTarget = parseTimeInTz(refDate, targetTz);
  const currentIsoDay = currentInTarget.isoDay;

  // Compute the actual Monday–Sunday week containing `refDate` in `targetTz`
  // so DST offsets and holidays reflect the real calendar week.
  const mondayDateKey = addDaysToDateKey(currentInTarget.dateKey, -(currentIsoDay - 1));
  const days: DaySchedule[] = [];

  for (let d = 1; d <= 7; d++) {
    const dayDateKey = addDaysToDateKey(mondayDateKey, d - 1);
    const meta = DAY_NAMES[d - 1] ?? {
      day: d,
      vi: `Ngày ${d}`,
      en: `Day ${d}`,
      shortVi: `T${d}`,
      shortEn: `D${d}`,
    };
    const segments: ScheduleSegment[] = [];

    let currentSegment: {
      status: MarketStatusKind;
      startMin: number;
      endMin: number;
    } | null = null;

    // Sample each 5-minute block of this day (0, 5, ..., 1435)
    for (let m = 0; m < 1440; m += 5) {
      const hour = Math.floor(m / 60);
      const min = m % 60;
      const hh = hour < 10 ? `0${hour}` : `${hour}`;
      const mm = min < 10 ? `0${min}` : `${min}`;
      const approxUtcMs = Date.parse(`${dayDateKey}T${hh}:${mm}:00Z`);
      const offsetMs = getTzOffsetMs(new Date(approxUtcMs), targetTz);
      let testMs = approxUtcMs - offsetMs;
      const refinedOffsetMs = getTzOffsetMs(new Date(testMs), targetTz);
      if (refinedOffsetMs !== offsetMs) {
        testMs = approxUtcMs - refinedOffsetMs;
      }
      const testDate = new Date(testMs);

      const status = isSymbolMarketClosed(profile.symbol, testDate, source).status;

      if (!currentSegment) {
        currentSegment = { status, startMin: m, endMin: m + 5 };
      } else if (currentSegment.status === status) {
        currentSegment.endMin = m + 5;
      } else {
        const labels = getSegmentLabels(currentSegment.status, currentSegment.startMin, currentSegment.endMin);
        segments.push({
          startMin: currentSegment.startMin,
          endMin: currentSegment.endMin,
          status: currentSegment.status,
          labelVi: labels.labelVi,
          labelEn: labels.labelEn,
          targetTimeRange: `${formatTime(currentSegment.startMin)} - ${formatTime(currentSegment.endMin)}`,
          exchangeTimeRange: "",
        });
        currentSegment = { status, startMin: m, endMin: m + 5 };
      }
    }

    if (currentSegment) {
      currentSegment.endMin = 1440;
      const labels = getSegmentLabels(currentSegment.status, currentSegment.startMin, currentSegment.endMin);
      segments.push({
        startMin: currentSegment.startMin,
        endMin: currentSegment.endMin,
        status: currentSegment.status,
        labelVi: labels.labelVi,
        labelEn: labels.labelEn,
        targetTimeRange: `${formatTime(currentSegment.startMin)} - ${formatTime(currentSegment.endMin)}`,
        exchangeTimeRange: "",
      });
    }

    days.push({
      dayOfWeek: d,
      date: dayDateKey,
      dayNameVi: meta.vi,
      dayNameEn: meta.en,
      shortNameVi: meta.shortVi,
      shortNameEn: meta.shortEn,
      segments,
      isToday: dayDateKey === currentInTarget.dateKey,
    });
  }

  return days;
}

function getTzOffsetMs(date: Date, timeZone: string): number {
  const parts = getTzFormatter(timeZone).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;

  const y = parseInt(map.year ?? "1970", 10);
  const m = parseInt(map.month ?? "1", 10) - 1;
  const d = parseInt(map.day ?? "1", 10);
  const rawH = parseInt(map.hour ?? "0", 10);
  const h = rawH === 24 ? 0 : rawH;
  const min = parseInt(map.minute ?? "0", 10);
  const sec = parseInt(map.second ?? "0", 10);

  const localUtcMs = Date.UTC(y, m, d, h, min, sec);
  return localUtcMs - date.getTime();
}

// Upcoming holidays

export function getSymbolUpcomingHolidays(
  symbolInput: string,
  limit: number = 6,
  fromDate: Date = new Date(),
  source?: string | null,
): SymbolHoliday[] {
  const profile = getSymbolProfile(symbolInput, source);
  if (profile.isContinuous247 || profile.assetClass === "crypto") return [];

  const rawList = getHolidaysForAssetClass(profile.assetClass, profile.symbol);
  const fromTimeMs = fromDate.getTime();
  const fromKey = parseTimeInTz(fromDate, profile.timezone).dateKey;

  const result: SymbolHoliday[] = [];

  for (const h of rawList) {
    // Construct Date at 12:00 UTC on that holiday
    const hDate = new Date(`${h.date}T12:00:00Z`);
    const diffMs = hDate.getTime() - fromTimeMs;
    const daysAway = Math.round(diffMs / 86400000);
    const isToday = h.date === fromKey;
    const isPast = daysAway < 0 && !isToday;

    if (!isPast || isToday) {
      result.push({
        date: h.date,
        nameVi: h.nameVi,
        nameEn: h.nameEn,
        status: h.status ?? "closed",
        exchange: profile.exchange,
        daysAway,
        isPast,
        isToday,
      });
    }

    if (result.length >= limit) break;
  }

  return result;
}

// Candlestick chart break overlay boxes

export function getSymbolMarketBreakBoxes(options: {
  symbol: string;
  startTimeSec: number;
  endTimeSec: number;
  minPrice?: number;
  maxPrice?: number;
  locale?: "vi" | "en";
  timeframe?: string;
  source?: string | null;
}): MarketBreakBox[] {
  const { symbol, startTimeSec, endTimeSec, locale = "vi", timeframe, source } = options;
  const profile = getSymbolProfile(symbol, source);

  // Crypto & 24/7 Perp venues have zero market breaks
  if (profile.isContinuous247 || profile.assetClass === "crypto") {
    return [];
  }

  // Weekly / Monthly macro timeframes do not show weekend breaks (bars already span weeks/months)
  if (timeframe) {
    const tf = timeframe.toLowerCase().trim();
    if (
      tf === "w1" ||
      tf === "1w" ||
      tf === "w" ||
      tf === "mn" ||
      tf === "mn1" ||
      tf === "1mn" ||
      tf === "1month" ||
      tf === "month"
    ) {
      return [];
    }
  }

  const boxes: MarketBreakBox[] = [];
  const minP = options.minPrice ?? 0;
  const maxP = options.maxPrice ?? 1000000;
  // Span generously across the vertical pane
  const top = maxP > minP ? maxP * 1.05 : 1000000;
  const bottom = maxP > minP ? Math.max(0.0001, minP * 0.95) : 0.0001;

  // Step across the time window by 1 hour (3600s) to detect weekend & holiday breaks
  // We merge contiguous closed periods into single boxes
  let currentBox: {
    startSec: number;
    endSec: number;
    status: MarketStatusKind;
    reason: string | null;
  } | null = null;

  const stepSec = 1800; // 30-minute sampling for smooth boundaries
  for (let t = startTimeSec; t <= endTimeSec; t += stepSec) {
    const status = isSymbolMarketClosed(profile.symbol, t * 1000, source);
    const isBreak = status.status === "weekend_closed" || status.status === "holiday_closed";

    if (isBreak) {
      if (!currentBox) {
        currentBox = {
          startSec: t,
          endSec: t + stepSec,
          status: status.status,
          reason: status.reason,
        };
      } else if (currentBox.status === status.status) {
        currentBox.endSec = t + stepSec;
      } else {
        // Emit previous box
        boxes.push(buildBreakBox(currentBox, profile, top, bottom, locale));
        currentBox = {
          startSec: t,
          endSec: t + stepSec,
          status: status.status,
          reason: status.reason,
        };
      }
    } else {
      if (currentBox) {
        boxes.push(buildBreakBox(currentBox, profile, top, bottom, locale));
        currentBox = null;
      }
    }
  }

  if (currentBox) {
    boxes.push(buildBreakBox(currentBox, profile, top, bottom, locale));
  }

  return boxes;
}

function buildBreakBox(
  box: { startSec: number; endSec: number; status: MarketStatusKind; reason: string | null },
  profile: SymbolMarketProfile,
  top: number,
  bottom: number,
  locale: "vi" | "en",
): MarketBreakBox {
  const isHoliday = box.status === "holiday_closed";
  const tag = isHoliday ? "Holiday Break" : "Weekend Break";
  const label =
    locale === "vi"
      ? isHoliday
        ? "Nghỉ Lễ Sàn"
        : "Nghỉ Cuối Tuần"
      : isHoliday
        ? "Holiday Break"
        : "Weekend Break";

  return {
    id: `market-break-${profile.symbol}-${box.startSec}`,
    top,
    bottom,
    startTime: box.startSec,
    endTime: box.endSec,
    color: isHoliday ? "rgba(168, 85, 247, 0.04)" : "rgba(244, 63, 94, 0.04)",
    borderColor: isHoliday ? "rgba(168, 85, 247, 0.25)" : "rgba(244, 63, 94, 0.25)",
    borderWidth: 1,
    dashed: true,
    kind: "session",
    subKind: isHoliday ? "holiday_separator" : "weekend_separator",
    isSeparator: true,
    sessionTag: tag,
    label,
    labelColor: isHoliday ? "#A855F7" : "#F43F5E",
    labelAlign: "top-center",
  };
}
