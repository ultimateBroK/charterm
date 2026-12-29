/**
 * Weekend & holiday detection for forex trading calendar.
 *
 * Forex markets are closed on weekends (Sat/Sun UTC) and major holidays.
 * Crypto (BTC, ETH) trades 24/7 — holiday detection only applies to
 * traditional forex/metals/indices.
 */
import { getSymbolMarketStatus, isPerp247Source, isSymbolMarketClosed } from "./market-schedule";


/** Global full-day forex market closures (New Year's Day & Christmas) — date-only (UTC) */
const GLOBAL_FULL_CLOSURE_HOLIDAYS: ReadonlySet<string> = new Set([
  "2026-01-01", // New Year's Day
  "2026-12-25", // Christmas Day
  "2027-01-01", // New Year's Day
  "2027-12-24", // Christmas (observed)
  "2027-12-25", // Christmas Day
]);

const HOLIDAY_NAMES: Record<string, { vi: string; en: string }> = {
  "2026-01-01": { vi: "Tết Dương Lịch", en: "New Year's Day" },
  "2026-01-19": { vi: "Ngày Martin Luther King Jr.", en: "Martin Luther King Jr. Day" },
  "2026-02-16": { vi: "Ngày Tổng Thống", en: "Presidents' Day" },
  "2026-04-03": { vi: "Thứ Sáu Tốt Lành", en: "Good Friday" },
  "2026-05-25": { vi: "Lễ Tưởng Niệm (Memorial Day)", en: "Memorial Day" },
  "2026-06-19": { vi: "Ngày Juneteenth", en: "Juneteenth" },
  "2026-07-03": { vi: "Quốc Khánh Mỹ", en: "Independence Day (observed)" },
  "2026-09-07": { vi: "Lễ Lao Động", en: "Labor Day" },
  "2026-11-26": { vi: "Lễ Tạ Ơn", en: "Thanksgiving" },
  "2026-12-25": { vi: "Lễ Giáng Sinh", en: "Christmas Day" },
  "2026-04-06": { vi: "Thứ Hai Phục Sinh", en: "Easter Monday" },
  "2026-05-04": { vi: "Nghỉ Lễ Ngân Hàng Đầu Tháng 5", en: "Early May Bank Holiday" },
  "2026-08-31": { vi: "Nghỉ Lễ Ngân Hàng Mùa Hè", en: "Summer Bank Holiday" },
  "2026-12-28": { vi: "Ngày Tặng Quà (Boxing Day)", en: "Boxing Day (observed)" },
  "2027-01-01": { vi: "Tết Dương Lịch", en: "New Year's Day" },
  "2027-01-18": { vi: "Ngày MLK", en: "MLK Day" },
  "2027-02-15": { vi: "Ngày Tổng Thống", en: "Presidents' Day" },
  "2027-03-26": { vi: "Thứ Sáu Tốt Lành", en: "Good Friday" },
  "2027-05-31": { vi: "Lễ Tưởng Niệm", en: "Memorial Day" },
  "2027-06-18": { vi: "Ngày Juneteenth", en: "Juneteenth (observed)" },
  "2027-07-05": { vi: "Quốc Khánh Mỹ", en: "Independence Day (observed)" },
  "2027-09-06": { vi: "Lễ Lao Động", en: "Labor Day" },
  "2027-11-25": { vi: "Lễ Tạ Ơn", en: "Thanksgiving" },
  "2027-12-24": { vi: "Lễ Giáng Sinh", en: "Christmas (observed)" },
  "2027-03-29": { vi: "Thứ Hai Phục Sinh", en: "Easter Monday" },
  "2027-05-03": { vi: "Nghỉ Lễ Ngân Hàng Đầu Tháng 5", en: "Early May Bank Holiday" },
  "2027-08-30": { vi: "Nghỉ Lễ Ngân Hàng Mùa Hè", en: "Summer Bank Holiday" },
  "2027-12-27": { vi: "Lễ Giáng Sinh", en: "Christmas (observed)" },
  "2027-12-28": { vi: "Ngày Tặng Quà", en: "Boxing Day" },
};

const VIETNAMESE_DAYS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

const ENGLISH_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Checks if NY time is currently inside weekend close window.
 * Forex markets close Friday 17:00 NY time and reopen Sunday 17:00 NY time.
 */
export function isWeekend(date: Date = new Date()): boolean {
  const nyParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(date);

  const weekdayStr = nyParts.find((p) => p.type === "weekday")?.value;
  const hour = parseInt(nyParts.find((p) => p.type === "hour")?.value || "0", 10);
  const minute = parseInt(nyParts.find((p) => p.type === "minute")?.value || "0", 10);
  const nyMinutes = hour * 60 + minute;

  // Friday after 17:00 NY, Saturday all day, Sunday before 17:00 NY
  const isFriAfterClose = weekdayStr === "Fri" && nyMinutes >= 17 * 60;
  const isSat = weekdayStr === "Sat";
  const isSunBeforeOpen = weekdayStr === "Sun" && nyMinutes < 17 * 60;

  if (isFriAfterClose || isSat || isSunBeforeOpen) return true;

  // Fallback to UTC day (Sat=6, Sun=0)
  const utcDay = date.getUTCDay();
  return utcDay === 0 || utcDay === 6;
}

/** True if date is a global full-day forex holiday (New Year / Christmas) */
export function isForexHoliday(date: Date = new Date()): boolean {
  return GLOBAL_FULL_CLOSURE_HOLIDAYS.has(dateKey(date));
}

/** Returns regional or global holiday metadata for the UTC date if applicable */
export function getRegionalHolidayInfo(
  date: Date = new Date(),
): { date: string; vi: string; en: string; isFullClosure: boolean } | null {
  const key = dateKey(date);
  const info = HOLIDAY_NAMES[key];
  if (!info) return null;
  return {
    date: key,
    vi: info.vi,
    en: info.en,
    isFullClosure: GLOBAL_FULL_CLOSURE_HOLIDAYS.has(key),
  };
}

/** True if market is closed — weekend OR holiday (symbol/source-aware if provided) */
export function isMarketClosed(
  date: Date = new Date(),
  symbol?: string,
  source?: string | null,
): boolean {
  if (isPerp247Source(source)) return false;
  if (symbol) {
    return isSymbolMarketClosed(symbol, date, source).isClosed;
  }
  return isWeekend(date) || isForexHoliday(date);
}

/** Human-readable reason if market is closed, or null (symbol/source-aware if provided) */
export function marketClosedReason(
  date: Date = new Date(),
  locale: "vi" | "en" = "vi",
  symbol?: string,
  source?: string | null,
): string | null {
  if (isPerp247Source(source)) return null;
  if (symbol) {
    const res = isSymbolMarketClosed(symbol, date, source);
    return locale === "en" ? res.localeReason.en : res.localeReason.vi;
  }
  const d = dateKey(date);
  const isEn = locale === "en";
  if (isForexHoliday(date)) {
    const h = HOLIDAY_NAMES[d];
    const name = h ? ` (${isEn ? h.en : h.vi})` : "";
    return isEn ? `Market Holiday ${d}${name}` : `Nghỉ Lễ ${d}${name}`;
  }
  if (isWeekend(date)) {
    const nyParts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      weekday: "short",
    }).formatToParts(date);
    const weekdayStr = nyParts.find((p) => p.type === "weekday")?.value;
    if (isEn) {
      return weekdayStr === "Sun"
        ? "Sunday: Market closed for weekend"
        : weekdayStr === "Sat"
          ? "Saturday: Market closed for weekend"
          : "Friday evening: Market closed for weekend";
    }
    return weekdayStr === "Sun"
      ? "Chủ Nhật: Thị trường đóng cửa nghỉ cuối tuần"
      : weekdayStr === "Sat"
        ? "Thứ Bảy: Thị trường đóng cửa nghỉ cuối tuần"
        : "Tối Thứ Sáu: Thị trường đóng cửa nghỉ cuối tuần";
  }
  return null;
}

export interface MarketStatusInfo {
  nowIso: string;
  dayOfWeekVN: string;
  dayOfWeekEN: string;
  dateStrVN: string;
  isWeekendClosed: boolean;
  isHolidayClosed: boolean;
  isHolidayNotice?: boolean;
  isMarketClosed: boolean;
  isFridayClosingSoon: boolean;
  closingTimeStr: string;
  reopenTimeStr: string;
  holidayName: string | null;
  reason: string | null;
  statusLabel: string;
  summaryPromptText: string;
}

/**
 * Returns comprehensive day-of-week, weekend, holiday, and market status information.
 */
export function getMarketStatusInfo(
  now: Date = new Date(),
  symbol?: string,
  source?: string | null,
): MarketStatusInfo {
  const parts7 = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const dayVNIndex = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }),
  ).getDay();
  const dayOfWeekVN = VIETNAMESE_DAYS[dayVNIndex] || "Thứ Bảy";
  const dayOfWeekEN = ENGLISH_DAYS[dayVNIndex] || "Saturday";

  const dateStrVN = `${parts7.find((p) => p.type === "day")?.value}/${parts7.find((p) => p.type === "month")?.value}/${parts7.find((p) => p.type === "year")?.value}`;

  // Check NY local time for market closing (Fri 17:00 NY -> Sun 17:00 NY)
  const nyParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);

  const nyWeekday = nyParts.find((p) => p.type === "weekday")?.value;
  const nyHour = parseInt(nyParts.find((p) => p.type === "hour")?.value || "0", 10);
  const nyMin = parseInt(nyParts.find((p) => p.type === "minute")?.value || "0", 10);
  const nyMinutes = nyHour * 60 + nyMin;

  const isFriAfterClose = nyWeekday === "Fri" && nyMinutes >= 17 * 60;
  const isSat = nyWeekday === "Sat";
  const isSunBeforeOpen = nyWeekday === "Sun" && nyMinutes < 17 * 60;
  const rawWeekendClosed = isFriAfterClose || isSat || isSunBeforeOpen;
  const key = dateKey(now);
  const rawHolidayClosed = isForexHoliday(now);
  const regionalHoliday = getRegionalHolidayInfo(now);
  const holidayInfo = HOLIDAY_NAMES[key] || null;
  const holidayName = holidayInfo ? `${holidayInfo.vi} (${holidayInfo.en})` : null;

  let weekendClosed = rawWeekendClosed;
  let holidayClosed = rawHolidayClosed;
  let marketClosed = weekendClosed || holidayClosed;
  let symBreak = false;
  let symHolidayNotice = false;
  let symCountdownTimeVN: string | null = null;

  const isPerpSource = isPerp247Source(source);
  if (isPerpSource) {
    weekendClosed = false;
    holidayClosed = false;
    symBreak = false;
    symHolidayNotice = false;
    marketClosed = false;
    symCountdownTimeVN = null;
  } else if (symbol) {
    const symDetail = getSymbolMarketStatus(symbol, now, "vi", source);
    weekendClosed = symDetail.status === "weekend_closed";
    holidayClosed = symDetail.status === "holiday_closed";
    symBreak = symDetail.status === "daily_break";
    symHolidayNotice = symDetail.status === "holiday_early_close";
    marketClosed = symDetail.isClosed;
    symCountdownTimeVN = symDetail.countdown?.timeVN ?? null;
  } else if (holidayClosed && !weekendClosed) {
    symCountdownTimeVN = getSymbolMarketStatus("EURUSD", now, "vi").countdown?.timeVN ?? null;
  }

  const isHolidayNotice =
    !isPerpSource &&
    (symHolidayNotice || (!marketClosed && Boolean(regionalHoliday && !regionalHoliday.isFullClosure)));

  // Friday closing soon check: Friday before 17:00 NY
  const isFridayClosingSoon = !isPerpSource && nyWeekday === "Fri" && nyMinutes < 17 * 60;
  const closingMinsRemaining = isFridayClosingSoon ? 17 * 60 - nyMinutes : 0;
  const closingHoursLeft = Math.floor(closingMinsRemaining / 60);
  const closingMinsLeft = closingMinsRemaining % 60;

  // Dynamic label for close/reopen
  const month = now.getUTCMonth(); // 0-11
  const isSummerDst = month >= 2 && month <= 9; // Approx April-October
  const closingTimeStr = isSummerDst
    ? "04:00 sáng Thứ Bảy (UTC+7)"
    : "05:00 sáng Thứ Bảy (UTC+7)";
  const defaultWeekendReopen = isSummerDst
    ? "04:00 sáng Thứ Hai (UTC+7)"
    : "05:00 sáng Thứ Hai (UTC+7)";
  const reopenTimeStr =
    !weekendClosed && symCountdownTimeVN ? symCountdownTimeVN : defaultWeekendReopen;

  let statusLabel = "[OPEN] ĐANG MỞ CỬA GIAO DỊCH BÌNH THƯỜNG";
  let reason: string | null = null;

  if (symBreak) {
    reason = "Đang trong giờ nghỉ bảo trì kỹ thuật hàng ngày";
    statusLabel = "[MAINT] ĐANG NGHỈ BẢO TRÌ KỸ THUẬT";
  } else if (holidayClosed) {
    reason = `Nghỉ Lễ (${holidayName || key})`;
    statusLabel = `[CLOSED] ĐANG NGHỈ LỄ (${holidayName || key})`;
  } else if (weekendClosed) {
    reason = "Đang nghỉ cuối tuần (Thị trường đóng cửa)";
    statusLabel = "[CLOSED] ĐANG NGHỈ CUỐI TUẦN (Thị trường đóng cửa)";
  } else if (isHolidayNotice && holidayName) {
    statusLabel = `[LIMITED] ĐANG MỞ CỬA: NGHỈ LỄ KHU VỰC (${holidayName}), thanh khoản mỏng`;
  } else if (isFridayClosingSoon && !symbol?.toUpperCase().includes("BTC") && !symbol?.toUpperCase().includes("ETH")) {
    statusLabel = `[CLOSING] SẮP ĐÓNG CỬA TUẦN (Còn ~${closingHoursLeft} tiếng ${closingMinsLeft} phút, đóng cửa lúc ${closingTimeStr})`;
  }

  const promptLines: string[] = [
    `THÔNG TIN NGÀY VÀ TRẠNG THÁI THỊ TRƯỜNG:`,
    `- Hôm nay: ${dayOfWeekVN} (${dayOfWeekEN}), ngày ${dateStrVN} (UTC+7).`,
    `- Trạng thái Forex / Vàng (XAUUSD) / Chỉ số / Hàng hóa: ${statusLabel}.`,
  ];

  if (weekendClosed) {
    promptLines.push(
      `  Thị trường đã đóng cửa từ ${closingTimeStr} và dự kiến MỞ CỬA TRỞ LẠI lúc ${reopenTimeStr}.`,
      `  QUY TẮC BẮT BUỘC KHI PHẢN HỒI:`,
      `  1. TUYỆT ĐỐI KHÔNG ghi "Còn X tiếng đóng cửa tuần" (vì hôm nay là ${dayOfWeekVN}, thị trường ĐÃ ĐÓNG CỬA nghỉ cuối tuần rồi).`,
      `  2. KHÔNG đưa ra tín hiệu khuyên vào lệnh live ngay lúc này cho Forex/Vàng. Nêu rõ kế hoạch/phân tích là dành cho khi thị trường mở cửa lại vào Thứ Hai.`,
      `  3. Tiền điện tử (Crypto: BTCUSD, ETHUSD) vẫn giao dịch 24/7 bình thường không nghỉ cuối tuần.`,
    );
  } else if (holidayClosed) {
    promptLines.push(
      `  QUY TẮC BẮT BUỘC: Nêu rõ thị trường đang NGHỈ LỄ (${holidayName || key}), dự kiến mở lại lúc ${reopenTimeStr}. Crypto (BTCUSD, ETHUSD) vẫn giao dịch 24/7.`,
    );
  } else if (isHolidayNotice && holidayName) {
    promptLines.push(
      `  LƯU Ý NGHỈ LỄ KHU VỰC: Thị trường VẪN ĐANG MỞ CỬA nhưng có lịch nghỉ lễ (${holidayName}), thanh khoản phiên Mỹ có thể mỏng và CME có thể đóng cửa sớm.`,
    );
  } else if (isFridayClosingSoon) {
    promptLines.push(
      `  QUY TẮC BẮT BUỘC: Nhắc nhở người dùng hạn chế mở lệnh mới gần giờ đóng cửa tuần (${closingTimeStr}), tránh giữ lệnh qua cuối tuần (rủi ro gap).`,
    );
  }

  return {
    nowIso: now.toISOString(),
    dayOfWeekVN,
    dayOfWeekEN,
    dateStrVN,
    isWeekendClosed: weekendClosed,
    isHolidayClosed: holidayClosed,
    isHolidayNotice,
    isMarketClosed: marketClosed,
    isFridayClosingSoon,
    closingTimeStr,
    reopenTimeStr,
    holidayName,
    reason,
    statusLabel,
    summaryPromptText: promptLines.join("\n"),
  };
}

