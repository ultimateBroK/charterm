import { kvGet, kvSet } from "@/lib/db/sqlite";
import {
  fetchEconomicCalendar,
  type CalendarEvent,
} from "@/lib/forex/calendar";
import {
  fetchWebAnalysis,
  type WebArticle,
} from "@/lib/forex/news-analysis-fetcher";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { resolveForexSymbol } from "@/lib/forex/instruments";

import { getWatchlistPrefs } from "./prefs";

// ── Trading week math ──────────────────────────────────────────────
// FX week: opens Monday 00:00 UTC, closes Friday 17:00 America/New_York
// (21:00/22:00 UTC tùy DST). Recap window = Mon 00:00 UTC → Fri 17:00 NY.

export type TradingWeekMeta = {
  weekKey: string;
  weekLabel: string;
  weekStart: string;
  weekEnd: string;
  marketClosed: boolean;
  nextClose: string;
};

const MS_HOUR = 3600_000;
const MS_DAY = 24 * MS_HOUR;

function nyParts(d: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
  };
}

/** ISO week key (calendar week của năm, ví dụ "2026-W31"). */
export function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    (((date.getTime() - yearStart.getTime()) / MS_DAY) + 1) / 7,
  );
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getTradingWeekMeta(now = new Date()): TradingWeekMeta {
  // Monday 00:00 UTC của tuần hiện tại
  const dow = now.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = dow === 0 ? 6 : dow - 1;
  const weekStart = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceMonday,
    ),
  );

  // Friday 17:00 NY → UTC. DST offset ±1h nên chỉnh 1 lần là đủ.
  const friday = new Date(weekStart.getTime() + 4 * MS_DAY);
  // Tham chiếu "thứ Sáu theo NY": 12:00 UTC chắc chắn vẫn là thứ Sáu tại NY (07:00–08:00 NY)
  const fridayRef = new Date(friday.getTime() + 12 * MS_HOUR);
  let endUtc = new Date(friday.getTime() + 22 * MS_HOUR); // guess 17:00 NY = 22:00 UTC
  for (let pass = 0; pass < 2; pass++) {
    const ny = nyParts(endUtc);
    // Delta tính theo giờ NY (17:00 − giờ NY hiện tại) — UTC dịch chuyển cùng lượng
    const deltaH = 17 - ny.hour;
    if (deltaH === 0) break;
    endUtc = new Date(endUtc.getTime() + deltaH * MS_HOUR);
  }
  // Đảm bảo nằm đúng ngày thứ Sáu theo NY
  const finalNy = nyParts(endUtc);
  if (finalNy.day !== nyParts(fridayRef).day) {
    endUtc = new Date(endUtc.getTime() - MS_DAY);
  }

  const marketClosed = now.getTime() >= endUtc.getTime();
  return {
    weekKey: isoWeekKey(now),
    weekLabel: `Tuần ${isoWeekKey(now).split("-W")[1]} · ${isoWeekKey(now).split("-")[0]}`,
    weekStart: weekStart.toISOString(),
    weekEnd: endUtc.toISOString(),
    marketClosed,
    nextClose: endUtc.toISOString(),
  };
}

// ── Recap types ────────────────────────────────────────────────────

export type RecapNewsItem = {
  title: string;
  source: string;
  url: string;
  symbol: string;
  category: "technical" | "fundamental";
  fetchedAt: string;
  snippet: string;
};

export type RecapEventItem = {
  title: string;
  currency: string;
  at: string;
  impact: CalendarEvent["impact"];
  forecast?: string;
  previous?: string;
  actual?: string;
};

export type RecapSymbolDay = {
  date: string;
  close: number;
  changePct: number;
};

export type RecapSymbol = {
  symbol: string;
  label: string;
  openPrice: number;
  closePrice: number;
  weekHigh: number;
  weekLow: number;
  weekChangePct: number;
  upDays: number;
  downDays: number;
  days: RecapSymbolDay[];
  trendLabel: "bullish" | "bearish" | "sideways";
};

export type WeeklyRecap = {
  kind: "weekly_recap";
  weekKey: string;
  weekLabel: string;
  weekStart: string;
  weekEnd: string;
  marketClosed: boolean;
  generatedAt: string;
  cached: boolean;
  symbols: RecapSymbol[];
  events: RecapEventItem[];
  news: RecapNewsItem[];
  errors: string[];
  modelBrief: string;
  disclaimer: string;
};

const RECAP_KV_PREFIX = "weekly_recap:";
const PARTIAL_TTL_MS = 60 * 60_000; // khi thị trường mở: làm mới tối đa 1 lần/giờ

function recapKvKey(weekKey: string): string {
  return `${RECAP_KV_PREFIX}${weekKey}`;
}

function isWeekDayBar(ts: number, weekStartMs: number, weekEndMs: number): boolean {
  return ts >= weekStartMs && ts < weekEndMs;
}

function toMs(ts: number): number {
  // API/seconds hoặc ms đều chấp nhận
  return ts < 1e12 ? ts * 1000 : ts;
}

export function buildSymbolRecap(
  symbol: string,
  bars: Array<{ timestamp: number; open: number; high: number; low: number; close: number }>,
  meta: TradingWeekMeta,
): RecapSymbol | null {
  const startMs = new Date(meta.weekStart).getTime();
  const endMs = new Date(meta.weekEnd).getTime();
  const weekBars = bars
    .map((b) => ({ ...b, timestamp: toMs(b.timestamp) }))
    .filter((b) => isWeekDayBar(b.timestamp, startMs, endMs))
    .sort((a, b) => a.timestamp - b.timestamp);

  if (weekBars.length === 0) return null;

  const prevBar = bars
    .map((b) => ({ ...b, timestamp: toMs(b.timestamp) }))
    .filter((b) => b.timestamp < startMs)
    .sort((a, b) => b.timestamp - a.timestamp)[0];

  const openPrice = weekBars[0]!.open;
  const closePrice = weekBars[weekBars.length - 1]!.close;
  const weekHigh = Math.max(...weekBars.map((b) => b.high));
  const weekLow = Math.min(...weekBars.map((b) => b.low));
  const base = prevBar?.close ?? openPrice;
  const weekChangePct = base !== 0 ? ((closePrice - base) / base) * 100 : 0;

  // Gom theo ngày (UTC) để đếm số ngày tăng/giảm
  const byDay = new Map<string, { open: number; close: number }>();
  for (const b of weekBars) {
    const dayKey = new Date(b.timestamp).toISOString().slice(0, 10);
    const cur = byDay.get(dayKey);
    if (!cur) {
      byDay.set(dayKey, { open: b.open, close: b.close });
    } else {
      cur.close = b.close;
    }
  }
  let upDays = 0;
  let downDays = 0;
  const days: RecapSymbolDay[] = [];
  for (const [date, d] of byDay) {
    const changePct = d.open !== 0 ? ((d.close - d.open) / d.open) * 100 : 0;
    if (changePct > 0) upDays++;
    else if (changePct < 0) downDays++;
    days.push({ date, close: Number(d.close.toFixed(5)), changePct: Math.round(changePct * 100) / 100 });
  }

  const trendLabel: RecapSymbol["trendLabel"] =
    weekChangePct > 0.4 ? "bullish" : weekChangePct < -0.4 ? "bearish" : "sideways";

  return {
    symbol,
    label: symbol,
    openPrice: Number(openPrice.toFixed(5)),
    closePrice: Number(closePrice.toFixed(5)),
    weekHigh: Number(weekHigh.toFixed(5)),
    weekLow: Number(weekLow.toFixed(5)),
    weekChangePct: Math.round(weekChangePct * 100) / 100,
    upDays,
    downDays,
    days,
    trendLabel,
  };
}

async function fetchSymbolBars(symbol: string): Promise<
  Array<{ timestamp: number; open: number; high: number; low: number; close: number }>
> {
  const resolved = resolveForexSymbol(symbol);
  if (!resolved) return [];
  const res = await fetchForexSeries({
    symbol: resolved,
    timeframe: "d1",
    lookbackDays: 14,
    maxChartBars: 40,
  });
  if ("error" in res || !res) return [];
  const bars = res.fullBars && res.fullBars.length > 0 ? res.fullBars : res.bars;
  return bars.map((b) => ({
    timestamp: b.timestamp,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
  }));
}

function formatEventLine(e: RecapEventItem): string {
  const t = new Date(e.at);
  const parts7 = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(t);
  const time7 = `${parts7.find((p) => p.type === "hour")?.value}:${parts7.find((p) => p.type === "minute")?.value} ${parts7.find((p) => p.type === "day")?.value}/${parts7.find((p) => p.type === "month")?.value}`;
  return (
    `${time7} UTC+7 | ${e.currency} ${e.impact.toUpperCase()} | ${e.title}` +
    (e.actual ? ` a=${e.actual}` : "") +
    (e.forecast ? ` f=${e.forecast}` : "") +
    (e.previous ? ` p=${e.previous}` : "")
  );
}

export function buildWeeklyRecapSummary(recap: Omit<WeeklyRecap, "modelBrief">): string {
  const lines: string[] = [
    `Tổng hợp diễn biến tuần ${recap.weekLabel} (${recap.weekStart.slice(0, 10)} → ${recap.weekEnd.slice(0, 10)} UTC, đóng cửa 17:00 NY)`,
    `Trạng thái: ${recap.marketClosed ? "THỊ TRƯỜNG ĐÃ ĐÓNG CỬA" : "Thị trường đang mở (bản tổng hợp tạm thời)"}`,
  ];

  if (recap.symbols.length > 0) {
    lines.push(`\n[KỸ THUẬT · ${recap.symbols.length} symbol]`);
    for (const s of recap.symbols) {
      const arrow = s.weekChangePct >= 0 ? "▲" : "▼";
      lines.push(
        `- ${s.symbol}: ${arrow} ${Math.abs(s.weekChangePct).toFixed(2)}% tuần | đóng ${s.closePrice} (mở ${s.openPrice}) | cao ${s.weekHigh} / thấp ${s.weekLow} | ${s.upDays} ngày tăng / ${s.downDays} ngày giảm | xu hướng ${s.trendLabel}`,
      );
    }
  }

  const highEvents = recap.events.filter((e) => e.impact === "high");
  if (highEvents.length > 0) {
    lines.push(`\n[SỰ KIỆN KINH TẾ · ${highEvents.length} tin HIGH impact]`);
    lines.push(...highEvents.slice(0, 10).map(formatEventLine));
  }

  if (recap.news.length > 0) {
    lines.push(`\n[TIN TỨC NỔI BẬT · ${recap.news.length} bài]`);
    lines.push(
      ...recap.news.slice(0, 12).map(
        (n) => `- [${n.source} | ${n.symbol}] ${n.title} => ${(n.snippet || n.title).slice(0, 160)}`,
      ),
    );
  }

  if (recap.errors.length > 0) {
    lines.push(`\n[LƯU Ý] ${recap.errors.join("; ")}`);
  }
  return lines.join("\n");
}

export async function buildWeeklyRecap(options?: {
  symbols?: string[];
  bypassCache?: boolean;
  now?: Date;
}): Promise<WeeklyRecap> {
  const meta = getTradingWeekMeta(options?.now ?? new Date());
  const weekStartMs = new Date(meta.weekStart).getTime();
  const weekEndMs = new Date(meta.weekEnd).getTime();

  const stored = kvGet(recapKvKey(meta.weekKey));
  if (stored && !options?.bypassCache) {
    try {
      const parsed = JSON.parse(stored) as WeeklyRecap;
      if (parsed.weekKey === meta.weekKey) {
        // Trạng thái đóng/mở thay đổi (vừa qua 17:00 NY thứ Sáu) → luôn rebuild.
        // Đã đóng cửa → cache vĩnh viễn cho tuần đó. Còn mở → tối đa 1h.
        const statusSame = parsed.marketClosed === meta.marketClosed;
        const freshEnough =
          statusSame &&
          (parsed.marketClosed ||
            Date.now() - new Date(parsed.generatedAt).getTime() < PARTIAL_TTL_MS);
        if (freshEnough) return { ...parsed, cached: true };
      }
    } catch {
      /* corrupt → rebuild */
    }
  }

  const symbolsInput = options?.symbols?.length
    ? options.symbols
    : getWatchlistPrefs().symbols;

  const errors: string[] = [];

  // 1) Kỹ thuật: OHLC d1 theo watchlist
  const symbolRecaps: RecapSymbol[] = [];
  await Promise.all(
    symbolsInput.slice(0, 8).map(async (raw) => {
      const sym = resolveForexSymbol(raw);
      if (!sym) return;
      try {
        const bars = await fetchSymbolBars(sym);
        const recap = buildSymbolRecap(sym, bars, meta);
        if (recap) symbolRecaps.push(recap);
        else errors.push(`${sym}: không có nến d1 trong tuần`);
      } catch (e) {
        errors.push(`${sym}: ${e instanceof Error ? e.message : "lỗi lấy dữ liệu"}`);
      }
    }),
  );
  symbolRecaps.sort((a, b) => b.weekChangePct - a.weekChangePct);

  // 2) Sự kiện kinh tế: tuần FF (chỉ G7 + CHF + CNY — tránh nhiễu)
  const events: RecapEventItem[] = [];
  try {
    const cal = await fetchEconomicCalendar({ preferredSource: "forexfactory" });
    if (!("error" in cal)) {
      const inWeek = cal.events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= weekStartMs && t < weekEndMs;
      });
      const majors = new Set(["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF", "CNY"]);
      events.push(
        ...inWeek
          .filter((e) => majors.has(e.currency.toUpperCase()))
          .map((e) => ({
            title: e.title,
            currency: e.currency,
            at: e.at,
            impact: e.impact,
            forecast: e.forecast,
            previous: e.previous,
            actual: e.actual,
          })),
      );
    }
  } catch (e) {
    errors.push(`calendar: ${e instanceof Error ? e.message : "lỗi"}`);
  }
  events.sort(
    (a, b) =>
      (a.impact === "high" ? 0 : 1) - (b.impact === "high" ? 0 : 1) ||
      a.at.localeCompare(b.at),
  );

  // 3) Tin tức: hot news + phân tích trong khoảng từ đầu tuần
  const news: RecapNewsItem[] = [];
  try {
    const hoursSinceWeekStart = Math.max(
      24,
      Math.ceil((Date.now() - weekStartMs) / MS_HOUR),
    );
    const web = await fetchWebAnalysis({
      maxAgeHours: hoursSinceWeekStart,
      limit: 30,
    });
    if (!("error" in web)) {
      news.push(
        ...web.articles.map((a) => ({
          title: a.title,
          source: a.source,
          url: a.url,
          symbol: a.symbol,
          category: a.category,
          fetchedAt: a.fetchedAt,
          snippet: a.snippet,
        })),
      );
    } else {
      errors.push(`news: ${web.error}`);
    }
  } catch (e) {
    errors.push(`news: ${e instanceof Error ? e.message : "lỗi"}`);
  }

  const recap: WeeklyRecap = {
    kind: "weekly_recap",
    weekKey: meta.weekKey,
    weekLabel: meta.weekLabel,
    weekStart: meta.weekStart,
    weekEnd: meta.weekEnd,
    marketClosed: meta.marketClosed,
    generatedAt: new Date().toISOString(),
    cached: false,
    symbols: symbolRecaps,
    events: events.slice(0, 25),
    news: news.slice(0, 20),
    errors,
    modelBrief: "",
    disclaimer:
      "Bản tổng hợp diễn biến tuần giao dịch (tin tức, sự kiện kinh tế, số liệu báo cáo, kỹ thuật OHLC) mang tính tham khảo và học tập — không phải lời khuyên đầu tư.",
  };
  recap.modelBrief = buildWeeklyRecapSummary(recap);

  kvSet(recapKvKey(meta.weekKey), JSON.stringify(recap));
  return recap;
}

/** Nhận recap của tuần hiện tại: cache nếu hợp lệ, tự rebuild khi qua mốc đóng cửa. */
export async function getWeeklyRecap(options?: {
  symbols?: string[];
  bypassCache?: boolean;
  now?: Date;
}): Promise<WeeklyRecap> {
  return buildWeeklyRecap(options);
}
