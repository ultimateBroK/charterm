/**
 * Dynamic system-prompt context builder (server-side).
 *
 * Everything that varies per chat request lives here: current date/time in
 * UTC & UTC+7, MT5 server time with DST detection (EET/EEST), market status,
 * live price snapshot, killzone/news lines and the client-supplied system.
 * The static SYSTEM_PROMPT stays untouched in front — prompt caching friendly.
 *
 * Pure function of `now` (plus optional extras) — unit-testable.
 */
import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";
import type { DeskSessionResponse } from "@/lib/desk/types";

/** Render the active-session line for the prompt (null when nothing active). */
export function formatSessionNowLine(s: DeskSessionResponse): string | null {
  if (s.isClosed) {
    return `🕐 Thị trường đóng cửa (${s.closedReason || "cuối tuần/lễ"})`;
  }
  const parts: string[] = [];
  if (s.sessions.length > 0) {
    parts.push(`Phiên: ${s.sessions.map((x) => x.label).join(", ")}`);
  }
  if (s.killzones.length > 0) {
    parts.push(`Killzone: ${s.killzones.map((x) => x.label).join(", ")}`);
  }
  if (s.silverBullets.some((x) => x.active)) {
    parts.push("⚡ Silver Bullet ACTIVE");
  }
  return parts.length > 0 ? `🕐 ${parts.join(" | ")}` : null;
}

export type DynamicContextExtras = {
  /** Active symbol/timeframe selected on the user's trading desk */
  activeDeskLine?: string | null;
  /** Optional live price-action snapshot (from buildLivePriceSnapshot) */
  priceSnapshot?: string | null;
  /** Optional active killzone line (e.g. "🕐 Killzone đang hoạt động: London KZ") */
  killzonesLine?: string | null;
  /** Optional high-impact news line (e.g. "⚠️ Tin sắp ra: NFP 19:30 UTC+7") */
  newsLine?: string | null;
  /** Optional Trade Memory brief (Tầng 1: Ký ức thực chiến & bài học) */
  tradeMemoryBrief?: string | null;
  /** Optional Asset Regime Profile brief (Tầng 3: Hồ sơ đặc tính & cạm bẫy cặp tiền) */
  assetProfileBrief?: string | null;
  /** Optional Pattern Probability brief (Tầng 2: Thư viện xác suất định lượng) */
  patternStatsBrief?: string | null;
  /** Client-supplied system string appended at the very end */
  clientSystem?: string | null;
};

/** Last Sunday of a month (0-based month index), UTC. */
function lastSundayOf(year: number, monthIndex: number): Date {
  const d = new Date(Date.UTC(year, monthIndex + 1, 1)); // 1st of next month
  d.setUTCDate(0); // last day of target month
  d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // back to last Sunday
  return d;
}

function fmtParts(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("day")}/${get("month")}/${get("year")}`, time: `${get("hour")}:${get("minute")}` };
}

export function buildDynamicContext(
  now: Date,
  extras: DynamicContextExtras = {},
): string {
  const utc = fmtParts(now, "UTC");
  const utc7 = fmtParts(now, "Asia/Ho_Chi_Minh");

  // MT5 brokers follow EET/EEST: DST (last Sun Mar → last Sun Oct) = UTC+2,
  // non-DST = UTC+3. Detect by calendar, not by host TZ.
  const utcYear = now.getUTCFullYear();
  const dstStart = lastSundayOf(utcYear, 2); // last Sun March
  const dstEnd = lastSundayOf(utcYear, 9); // last Sun October
  const isSummer = now >= dstStart && now < dstEnd;
  const offsetHours = isSummer ? 2 : 3;
  const label = isSummer
    ? "UTC+2 (Mùa hè / DST)"
    : "UTC+3 (Mùa đông / non-DST)";
  const mt5Parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: isSummer ? "Europe/Helsinki" : "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => mt5Parts.find((p) => p.type === t)?.value ?? "";
  const mt5DateStr = `${get("day")}/${get("month")}/${get("year")}`;
  const mt5Time = `${get("hour")}:${get("minute")}`;

  const market = getMarketStatusInfo(now);

  return [
    `Thời điểm hiện tại: ${utc.date} ${utc.time} UTC (${utc7.date} ${utc7.time} UTC+7) [${market.dayOfWeekVN}]. Đơn vị ngày hiển thị chuẩn: DD/MM/YYYY.`,
    `Giờ MT5 server hiện tại: ${mt5DateStr} ${mt5Time} ${label}. Để đổi MT5 → UTC: trừ ${offsetHours}h. Để đổi MT5 → UTC+7: cộng ${7 - offsetHours}h.`,
    market.summaryPromptText,
    extras.activeDeskLine,
    extras.killzonesLine,
    extras.newsLine,
    extras.priceSnapshot,
    extras.tradeMemoryBrief,
    extras.patternStatsBrief,
    extras.assetProfileBrief,
    extras.clientSystem ? `\n\n${extras.clientSystem}` : "",
  ]
    .filter((s) => s != null && s.trim().length > 0)
    .join("\n\n");
}

export type LivePriceSnapshotData = {
  symbol: string;
  lastClose: number;
  open: number;
  high: number;
  low: number;
  highestHigh: number;
  lowestLow: number;
  decimals: number;
  shortTermVi: string;
  candleMetrics?: {
    closeThird: string;
    isDisplacement: boolean;
    isCompression: boolean;
    relativeAtr: number;
  };
  priceActionVi: string;
  source?: string;
};

/** Pure formatting — testable without network. */
export function formatLivePriceSnapshot(d: LivePriceSnapshotData): string {
  const candlePart = d.candleMetrics
    ? `- Giải phẫu nến M15: Đóng cửa ${d.candleMetrics.closeThird === "top_third" ? "1/3 đỉnh (Phe Mua)" : d.candleMetrics.closeThird === "bottom_third" ? "1/3 đáy (Phe Bán)" : "1/3 giữa (Lưỡng lự)"}, Xung lực=${d.candleMetrics.isDisplacement ? "Displacement (>1.2 ATR)" : d.candleMetrics.isCompression ? "Nén (<0.5 ATR)" : `Bình thường (${d.candleMetrics.relativeAtr}x ATR)`}\n`
    : "";

  const sourceLabel = d.source ? ` [Nguồn: ${d.source.toUpperCase()}]` : "";

  return (
    `\n\n[REAL-TIME PRICE ACTION & SHORT-TERM TREND SNAPSHOT - ${d.symbol}]\n` +
    `- Giá hiện tại (Live Quote): ${d.lastClose.toFixed(d.decimals)}${sourceLabel}\n` +
    `- Biến độ nến M15 gần nhất: Open=${d.open.toFixed(d.decimals)}, High=${d.high.toFixed(d.decimals)}, Low=${d.low.toFixed(d.decimals)}, Close=${d.lastClose.toFixed(d.decimals)}\n` +
    `- Cực trị trong chuỗi nến gần nhất: High cao nhất=${d.highestHigh.toFixed(d.decimals)}, Low thấp nhất=${d.lowestLow.toFixed(d.decimals)}\n` +
    `- Đánh giá xu hướng ngắn hạn M15: ${d.shortTermVi}\n` +
    candlePart +
    `- Mô hình & Cấu trúc Price Action: ${d.priceActionVi}\n` +
    `- HƯỚNG DẪN AI: Khi đánh giá kế hoạch giao dịch (Buy/Sell, Entry, TP, SL) cho ${d.symbol}, BẮT BUỘC kết hợp Đánh giá xu hướng ngắn hạn M15 ở trên và so sánh các mốc giá với Giá hiện tại (${d.lastClose.toFixed(d.decimals)}). Nếu giá đã chạy qua vùng Entry hoặc chạm TP/SL trong chuỗi nến gần nhất, phải thông báo rõ kế hoạch đã đóng/qua điểm vào, KHÔNG được tư vấn chờ giá về điểm cũ nếu cấu trúc đã bị phá vỡ.`
  );
}
