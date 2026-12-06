import type { Locale } from "./locale";
import type { Messages } from "./messages-types";
import { en } from "./messages-en";
import { vi } from "./messages-vi";

export type { Messages } from "./messages-types";
export const MESSAGES: Record<Locale, Messages> = { en, vi };

/** Localize common bias / confluence tokens from SMC payloads. */
export function localizeBias(raw: string, bias: Messages["bias"]): string {
  const s = raw.toLowerCase().trim();
  // Prefer full confluence tokens before bare bull/bear matches
  if (s.includes("aligned") && s.includes("bull")) {
    return `${bias.aligned} · ${bias.bullish}`;
  }
  if (s.includes("aligned") && s.includes("bear")) {
    return `${bias.aligned} · ${bias.bearish}`;
  }
  if (s.includes("mix") || s.includes("conflict")) return bias.mixed;
  if (s.includes("bull")) return bias.bullish;
  if (s.includes("bear")) return bias.bearish;
  if (s.includes("aligned")) return bias.aligned;
  if (s.includes("neutral")) return bias.neutral;
  // Never surface pipe dumps / key=value machine briefs in UI
  if (s.includes("=") || s.includes("|")) return bias.neutral;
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

export function localizeError(
  rawError: string | null | undefined,
  locale: Locale,
): string {
  if (!rawError) return "";
  const msg = rawError.toString();
  const lower = msg.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("giới hạn")
  ) {
    return locale === "vi"
      ? "Máy chủ Gate đang giới hạn số lượng yêu cầu (Status 429). Vui lòng thử lại sau vài giây."
      : "Gate server rate limit reached (Status 429). Please try again in a few seconds.";
  }

  if (
    lower.includes("correlation") ||
    lower.includes("tương quan") ||
    lower.includes("≥2 series") ||
    lower.includes(">=2 series") ||
    lower.includes("2 series") ||
    lower.includes("2 symbols")
  ) {
    return locale === "vi"
      ? "Cần ≥2 series với ≥5 nến timestamp chung để tính tương quan (align theo thời gian)."
      : "Need ≥2 series with ≥5 common timestamp bars to compute correlation (time-aligned).";
  }

  if (
    lower.includes("no market data") ||
    lower.includes("không có dữ liệu") ||
    lower.includes("empty series")
  ) {
    return locale === "vi"
      ? "Không có dữ liệu thị trường cho khoảng thời gian đã chọn."
      : "No market data available for the selected timeframe and date range.";
  }

  if (
    lower.includes("không đủ dữ liệu") ||
    lower.includes("không có đủ dữ liệu") ||
    lower.includes("insufficient") ||
    lower.includes("not enough data")
  ) {
    return locale === "vi"
      ? "Không đủ dữ liệu nến để phân tích trên khung thời gian đã chọn."
      : "Insufficient candlestick data for analysis on the selected timeframe.";
  }

  if (
    lower.includes("unsupported pair") ||
    lower.includes("cặp không hỗ trợ") ||
    lower.includes("invalid symbol")
  ) {
    return locale === "vi"
      ? "Cặp tiền hoặc tài sản không được hỗ trợ."
      : "Unsupported currency pair or instrument.";
  }

  if (
    lower.includes("invalid fromdate") ||
    lower.includes("fromdate không hợp lệ") ||
    lower.includes("invalid date")
  ) {
    return locale === "vi"
      ? "Khoảng thời gian bắt đầu không hợp lệ (Dùng YYYY-MM-DD)."
      : "Invalid start date format (Use YYYY-MM-DD).";
  }

  if (
    lower.includes("calendar") ||
    lower.includes("lịch kinh tế") ||
    lower.includes("tradingview") ||
    lower.includes("biquote") ||
    lower.includes("fxempire")
  ) {
    return locale === "vi"
      ? "Dữ liệu lịch kinh tế tạm thời không khả dụng. Vui lòng thử lại sau."
      : "Economic calendar data is currently unavailable. Please try again later.";
  }

  if (
    lower.includes("session") ||
    lower.includes("phiên giao dịch")
  ) {
    return locale === "vi"
      ? "Dữ liệu phiên giao dịch tạm thời không khả dụng."
      : "Market session data is currently unavailable.";
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("network down") ||
    lower.includes("network error") ||
    lower.includes("econnrefused") ||
    lower.includes("không thể kết nối") ||
    lower.includes("lỗi kết nối") ||
    lower.includes("không thể tải")
  ) {
    return locale === "vi"
      ? "Không thể tải dữ liệu thị trường. Vui lòng kiểm tra kết nối mạng và thử lại."
      : "Unable to load market data. Please check your network connection and try again.";
  }

  return msg;
}
