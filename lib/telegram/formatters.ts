import type {
  TelegramNotificationConfig,
  Mt5Position,
  Mt5HistoryTrade,
  Mt5AccountSummary,
} from "@/lib/mt5/types";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

// ---------------------------------------------------------------------------
// Telegram Animated Custom Emoji IDs (built-in sticker set, no Fragment needed)
// These are standard Telegram animated emoji sticker IDs that work for all bots.
// Fallback Unicode emoji is displayed when animated version cannot render.
// ---------------------------------------------------------------------------
export const ANIMATED_EMOJI = {
  rocket:       "5368324170671202286", // 🚀
  fire:         "5422761451985630452", // 🔥
  moneyBag:     "5445284980978621387", // 💰
  checkGreen:   "5368324170671202286", // ✅
  crossRed:     "5447644880824181073", // ❌
  warning:      "5445284980978621387", // ⚠️
  alarm:        "5462882007451185519", // 🚨
  chart:        "5467375890482073598", // 📊
  trending_up:  "5375400939396757816", // 📈
  trending_dn:  "5375515458175026645", // 📉
  gear:         "5471952986970267163", // ⚙️
  bell:         "5373143987585925126", // 🔔
  trophy:       "5445284980978621387", // 🏆
  scales:       "", // ⚖️ (fallback only — no standard animated ID)
  green_square: "5368324170671202286", // 🟩
  red_square:   "5447644880824181073", // 🟥
  dollar:       "5445299099299386626", // 💵
  bank:         "5471952986970267163", // 🏦
} as const;

// ---------------------------------------------------------------------------
// HTML escape — replaces MarkdownV2 escaping since we use parse_mode: "HTML"
// ---------------------------------------------------------------------------
export function escapeHtml(text: string | number): string {
  const str = String(text);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------------------------------------------------------------------------
// tgEmoji — wraps a fallback emoji in <tg-emoji> for animated rendering.
// If no emojiId is provided, just returns the fallback.
// ---------------------------------------------------------------------------
export function tgEmoji(fallback: string, emojiId?: string): string {
  if (!emojiId) return fallback;
  return `<tg-emoji emoji-id="${emojiId}">${fallback}</tg-emoji>`;
}

/**
 * @deprecated Use escapeHtml instead. Kept for backward-compatibility only.
 */
export function escapeMarkdownV2(text: string | number): string {
  return escapeHtml(text);
}

/**
 * Inferred decimal places from price.
 */
export function inferPriceDigits(price: number, fallback = 2): number {
  if (!Number.isFinite(price)) return fallback;
  const str = String(price);
  const dot = str.indexOf(".");
  if (dot === -1) return fallback;
  const digits = str.length - dot - 1;
  if (digits <= 0) return fallback;
  return Math.min(digits, 6);
}

/**
 * Formats MT5 datetime string (e.g. "2026.08.09 11:25:17" or ISO string) to standardized local time (Asia/Ho_Chi_Minh / UTC+7).
 */
export function formatToLocalDateTime(timeInput?: string, includeTimezone = true, serverOffsetHours = 3): string {
  if (!timeInput) return "";

  try {
    const trimmed = timeInput.trim();

    // Check if format is MT5 local date (YYYY.MM.DD HH:mm:ss, YYYY-MM-DD HH:mm:ss, etc.) without explicit offset
    const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
    if (match && !trimmed.endsWith("Z") && !/[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const [, y, m, d, hh, mm, ss] = match;
      const utcMs = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss) - serverOffsetHours * 3600 * 1000;
      const utcDate = new Date(utcMs);

      const localStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(utcDate).replace(",", "");

      return includeTimezone ? `${localStr} (UTC+7)` : localStr;
    }

    // Standard ISO string or timestamp with explicit timezone
    const date = new Date(trimmed);
    if (!isNaN(date.getTime())) {
      const localStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(date).replace(",", "");

      return includeTimezone ? `${localStr} (UTC+7)` : localStr;
    }
  } catch (e) {}

  return timeInput;
}

/**
 * Calculates trade holding duration between openTime and closeTime.
 */
export function formatTradeDuration(openTimeStr?: string, closeTimeStr?: string, isVi = true): string {
  if (!openTimeStr || !closeTimeStr) return "";

  try {
    const parseTimeToMs = (str: string): number => {
      const trimmed = str.trim();
      if (/^\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
        const parts = trimmed.split(/[\s.:]/);
        return Date.UTC(
          parseInt(parts[0], 10),
          parseInt(parts[1], 10) - 1,
          parseInt(parts[2], 10),
          parseInt(parts[3], 10),
          parseInt(parts[4], 10),
          parseInt(parts[5], 10)
        );
      }
      return new Date(trimmed).getTime();
    };

    const start = parseTimeToMs(openTimeStr);
    const end = parseTimeToMs(closeTimeStr);
    if (isNaN(start) || isNaN(end) || end < start) return "";

    const totalSeconds = Math.floor((end - start) / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    const pad = (n: number) => String(n).padStart(2, "0");

    if (days > 0) {
      return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  } catch (e) {
    return "";
  }
}

/**
 * Extracts and sanitizes non-empty chat IDs from TelegramNotificationConfig.
 * Handles both new multi-channel `chatIds: string[]` and legacy `chatId: string`.
 */
export function getTelegramChatIds(config: TelegramNotificationConfig): string[] {
  const set = new Set<string>();

  // If activeChatIds is defined, ONLY include channels that are active/checked
  if (Array.isArray(config.activeChatIds)) {
    for (const cid of config.activeChatIds) {
      if (typeof cid === "string" && cid.trim().length > 0) {
        set.add(cid.trim());
      }
    }
    return Array.from(set);
  }

  if (Array.isArray(config.chatIds)) {
    for (const cid of config.chatIds) {
      if (typeof cid === "string" && cid.trim().length > 0) {
        set.add(cid.trim());
      }
    }
  }
  if (set.size === 0 && config.chatId && config.chatId.trim().length > 0) {
    set.add(config.chatId.trim());
  }
  return Array.from(set);
}

/**
 * Format notification when a new position is opened.
 * Clearly distinguishes BUY (LONG) vs SELL (SHORT).
 * Uses clean Telegram HTML tags, code snippets, and consistent single emoji headers.
 */
export function formatTradeOpenedMessage(
  config: TelegramNotificationConfig,
  position: Mt5Position
): string {
  const isVi = config.language === "vi";
  const isBuy = position.type === "BUY";
  const typeText = isBuy ? "BUY (LONG)" : "SELL (SHORT)";
  const headerEmoji = isBuy ? "🟢" : "🔴";

  const headerText = isVi
    ? `${headerEmoji} THÔNG BÁO MỞ LỆNH MỚI`
    : `${headerEmoji} NEW TRADE OPENED`;

  let lines: string[] = [];
  lines.push(`<b>${escapeHtml(headerText)}</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`• <b>${isVi ? "Cặp tiền (Symbol)" : "Symbol"}:</b> <code>${escapeHtml(position.symbol)}</code>`);
  lines.push(`• <b>${isVi ? "Loại lệnh" : "Type"}:</b> ${headerEmoji} <b>${escapeHtml(typeText)}</b>`);

  if (config.showVolume) {
    lines.push(`• <b>${isVi ? "Khối lượng" : "Volume"}:</b> <code>${escapeHtml(position.volume)} Lot</code>`);
  }

  lines.push(`• <b>${isVi ? "Giá mở lệnh" : "Entry Price"}:</b> <code>${escapeHtml(position.openPrice)}</code>`);

  if (config.showStopLoss) {
    const slText =
      position.sl > 0
        ? `<code>${escapeHtml(position.sl)}</code>`
        : `<i>${escapeHtml(isVi ? "Chưa đặt" : "None")}</i>`;
    lines.push(`• <b>${isVi ? "Cắt lỗ (SL)" : "Stop Loss"}:</b> ${slText}`);
  }

  if (config.showTakeProfit) {
    const tpText =
      position.tp > 0
        ? `<code>${escapeHtml(position.tp)}</code>`
        : `<i>${escapeHtml(isVi ? "Chưa đặt" : "None")}</i>`;
    lines.push(`• <b>${isVi ? "Chốt lãi (TP)" : "Take Profit"}:</b> ${tpText}`);
  }

  if (config.showTradeId) {
    lines.push(`• <b>${isVi ? "Mã lệnh (Ticket)" : "Ticket ID"}:</b> <code>#${escapeHtml(position.ticket)}</code>`);
  }

  if (config.showComment && position.comment) {
    lines.push(`• <b>${isVi ? "Ghi chú" : "Comment"}:</b> <i>${escapeHtml(position.comment)}</i>`);
  }

  const timeFormatted =
    config.useLocalTimezone !== false
      ? formatToLocalDateTime(position.openTime)
      : position.openTime;
  lines.push(`• <b>${isVi ? "Thời gian mở" : "Open Time"}:</b> <i>${escapeHtml(timeFormatted)}</i>`);
  return lines.join("\n");
}

export type PositionReportContext = {
  index?: number;
  total?: number;
  account?: Mt5AccountSummary;
  symbolPositions?: Mt5Position[];
  allPositions?: Mt5Position[];
};

/**
 * Format notification for manual position status chart dispatch caption.
 * Supports multi-position context (order index [1/N], same-symbol summary, and account overview).
 */
export function formatPositionStatusChartMessage(
  config: TelegramNotificationConfig,
  position: Mt5Position,
  context?: PositionReportContext
): string {
  const isVi = config.language === "vi";
  const isBuy = position.type === "BUY";
  const typeText = isBuy ? "BUY (LONG)" : "SELL (SHORT)";
  const typeCircle = isBuy ? "🟢" : "🔴";

  let headerText = isVi
    ? `📊 BÁO CÁO TRẠNG THÁI VỊ THẾ`
    : `📊 POSITION STATUS REPORT`;

  if (context?.index && context?.total && context.total > 1) {
    headerText += ` [${context.index}/${context.total}]`;
  } else if (context?.total && context.total > 1) {
    headerText += isVi
      ? ` (${context.total} LỆNH MỞ)`
      : ` (${context.total} OPEN ORDERS)`;
  }

  let lines: string[] = [];
  lines.push(`<b>${escapeHtml(headerText)}</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`• <b>${isVi ? "Cặp tiền" : "Symbol"}:</b> <code>${escapeHtml(position.symbol)}</code>`);
  lines.push(`• <b>${isVi ? "Loại lệnh" : "Type"}:</b> ${typeCircle} <b>${escapeHtml(typeText)}</b>`);

  if (config.showVolume) {
    lines.push(`• <b>${isVi ? "Khối lượng" : "Volume"}:</b> <code>${escapeHtml(position.volume)} Lot</code>`);
  }

  lines.push(`• <b>${isVi ? "Giá mở (Entry)" : "Entry Price"}:</b> <code>${escapeHtml(position.openPrice)}</code>`);

  if (position.currentPrice && position.currentPrice > 0) {
    lines.push(`• <b>${isVi ? "Giá hiện tại" : "Current Price"}:</b> <code>${escapeHtml(position.currentPrice)}</code>`);
  }

  if (config.showStopLoss) {
    const slText =
      position.sl > 0
        ? `<code>${escapeHtml(position.sl)}</code>`
        : `<i>${escapeHtml(isVi ? "Chưa đặt" : "None")}</i>`;
    lines.push(`• <b>${isVi ? "Cắt lỗ (SL)" : "Stop Loss"}:</b> ${slText}`);
  }

  if (config.showTakeProfit) {
    const tpText =
      position.tp > 0
        ? `<code>${escapeHtml(position.tp)}</code>`
        : `<i>${escapeHtml(isVi ? "Chưa đặt" : "None")}</i>`;
    lines.push(`• <b>${isVi ? "Chốt lãi (TP)" : "Take Profit"}:</b> ${tpText}`);
  }

  if (position.profit !== undefined) {
    const netPnl = (position.profit || 0) + (position.swap || 0) + (position.commission || 0);
    const pnlSign = netPnl >= 0 ? "+" : "-";
    const pnlEmoji = netPnl >= 0 ? "🟩" : "🟥";
    lines.push(
      `• <b>${isVi ? "Lợi nhuận (P/L)" : "Current P/L"}:</b> ${pnlEmoji} <b>${pnlSign}$${escapeHtml(Math.abs(netPnl).toFixed(2))} USD</b>`
    );
  }

  if (config.showTradeId) {
    lines.push(`• <b>${isVi ? "Mã lệnh (Ticket)" : "Ticket ID"}:</b> <code>#${escapeHtml(position.ticket)}</code>`);
  }

  if (config.showComment && position.comment) {
    lines.push(`• <b>${isVi ? "Ghi chú" : "Comment"}:</b> <i>${escapeHtml(position.comment)}</i>`);
  }

  const timeFormatted =
    config.useLocalTimezone !== false
      ? formatToLocalDateTime(position.openTime)
      : position.openTime;
  lines.push(`• <b>${isVi ? "Thời gian mở" : "Open Time"}:</b> <i>${escapeHtml(timeFormatted)}</i>`);

  // Same-symbol multi-order summary if 2+ positions on the same symbol exist
  if (context?.symbolPositions && context.symbolPositions.length > 1) {
    const symTotalVol = context.symbolPositions.reduce((acc, p) => acc + (p.volume || 0), 0);
    const symTotalPnl = context.symbolPositions.reduce(
      (acc, p) => acc + (p.profit || 0) + (p.swap || 0) + (p.commission || 0),
      0
    );
    const symPnlSign = symTotalPnl >= 0 ? "+" : "-";
    const symPnlEmoji = symTotalPnl >= 0 ? "🟩" : "🟥";
    lines.push(
      `• <b>${isVi ? "Tổng vị thế cặp này" : "Same-Symbol Total"}:</b> <code>${context.symbolPositions.length} ${isVi ? "lệnh" : "orders"}</code> (<code>${escapeHtml(symTotalVol.toFixed(2))} Lot</code> | ${symPnlEmoji} <b>${symPnlSign}$${escapeHtml(Math.abs(symTotalPnl).toFixed(2))} USD</b>)`
    );
  }

  // Account / Portfolio overview footer when multiple orders exist or account summary is available
  const totalPositionsCount = context?.allPositions?.length ?? (context?.total && context.total > 1 ? context.total : undefined);
  const totalFloating =
    context?.account?.floatingProfit !== undefined
      ? context.account.floatingProfit
      : context?.allPositions && context.allPositions.length > 1
      ? context.allPositions.reduce((acc, p) => acc + (p.profit || 0) + (p.swap || 0) + (p.commission || 0), 0)
      : undefined;

  if (totalFloating !== undefined || (context?.account && totalPositionsCount && totalPositionsCount > 1)) {
    lines.push("");
    lines.push(`<b>💼 ${escapeHtml(isVi ? "TỔNG QUAN TÀI KHOẢN" : "ACCOUNT OVERVIEW")}</b>`);
    if (totalFloating !== undefined) {
      const tfSign = totalFloating >= 0 ? "+" : "-";
      const tfEmoji = totalFloating >= 0 ? "🟩" : "🟥";
      const cntStr = totalPositionsCount ? ` (<code>${totalPositionsCount} ${isVi ? "lệnh mở" : "open orders"}</code>)` : "";
      lines.push(
        `• <b>${isVi ? "Tổng Floating P/L" : "Total Floating P/L"}:</b> ${tfEmoji} <b>${tfSign}$${escapeHtml(Math.abs(totalFloating).toFixed(2))} USD</b>${cntStr}`
      );
    }
    if (context?.account) {
      lines.push(
        `• <b>Balance:</b> <code>$${escapeHtml(context.account.balance.toFixed(2))} USD</code> | <b>Equity:</b> <code>$${escapeHtml(context.account.equity.toFixed(2))} USD</code>`
      );
    }
  }

  return lines.join("\n");
}

/**
 * Format combined position status report for a symbol group (e.g. 2+ orders on USDCAD.x).
 * Provides clean multi-order breakdown, weighted average entry, total symbol P/L, and account overview.
 */
export function formatGroupedPositionStatusChartMessage(
  config: TelegramNotificationConfig,
  symbol: string,
  positions: Mt5Position[],
  context?: {
    groupIndex?: number;
    groupTotal?: number;
    account?: Mt5AccountSummary;
    allPositions?: Mt5Position[];
  }
): string {
  const isVi = config.language === "vi";
  if (!positions || positions.length === 0) {
    return isVi
      ? `<b>📊 BÁO CÁO TRẠNG THÁI VỊ THẾ: ${escapeHtml(symbol)}</b>\n<i>Hiện không có lệnh nào đang mở.</i>`
      : `<b>📊 POSITION STATUS REPORT: ${escapeHtml(symbol)}</b>\n<i>No open positions active.</i>`;
  }

  if (positions.length === 1) {
    return formatPositionStatusChartMessage(config, positions[0]!, {
      index: context?.groupIndex,
      total: context?.groupTotal,
      account: context?.account,
      symbolPositions: positions,
      allPositions: context?.allPositions,
    });
  }

  const totalVolume = positions.reduce((acc, p) => acc + (p.volume || 0), 0);
  const totalNetPnl = positions.reduce(
    (acc, p) => acc + (p.profit || 0) + (p.swap || 0) + (p.commission || 0),
    0
  );
  const buyCount = positions.filter((p) => p.type === "BUY").length;
  const sellCount = positions.filter((p) => p.type === "SELL").length;
  const directionType =
    buyCount > 0 && sellCount > 0
      ? "HEDGE"
      : buyCount > 0
      ? "BUY (LONG)"
      : "SELL (SHORT)";
  const directionEmoji =
    buyCount > 0 && sellCount > 0 ? "⚖️" : buyCount > 0 ? "🟢" : "🔴";

  const totalVolForAvg = positions.reduce(
    (acc, p) => (p.openPrice > 0 ? acc + (p.volume || 0) : acc),
    0
  );
  const weightedEntry =
    totalVolForAvg > 0
      ? positions.reduce(
          (acc, p) => (p.openPrice > 0 ? acc + p.openPrice * (p.volume || 0) : acc),
          0
        ) / totalVolForAvg
      : positions[0]!.openPrice;

  const currentPrice = positions.find((p) => p.currentPrice && p.currentPrice > 0)?.currentPrice;
  const pnlSign = totalNetPnl >= 0 ? "+" : "-";
  const pnlEmoji = totalNetPnl >= 0 ? "🟩" : "🟥";

  const idxBadge =
    context?.groupTotal && context.groupTotal > 1 && context.groupIndex
      ? ` [${context.groupIndex}/${context.groupTotal}]`
      : "";

  const headerText = isVi
    ? `📊 BÁO CÁO VỊ THẾ: ${symbol} (${positions.length} LỆNH)${idxBadge}`
    : `📊 POSITION STATUS REPORT: ${symbol} (${positions.length} ORDERS)${idxBadge}`;

  let lines: string[] = [];
  lines.push(`<b>${escapeHtml(headerText)}</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`• <b>${isVi ? "Cặp tiền" : "Symbol"}:</b> <code>${escapeHtml(symbol)}</code>`);
  lines.push(
    `• <b>${isVi ? "Hướng lệnh" : "Direction"}:</b> ${directionEmoji} <b>${escapeHtml(directionType)}</b>`
  );
  lines.push(
    `• <b>${isVi ? "Tổng khối lượng" : "Total Volume"}:</b> <code>${escapeHtml(totalVolume.toFixed(2))} Lot</code> (<code>${positions.length} ${isVi ? "vị thế" : "positions"}</code>)`
  );
  lines.push(
    `• <b>${isVi ? "Giá vào lệnh TB" : "Avg Entry Price"}:</b> <code>${escapeHtml(weightedEntry.toFixed(inferPriceDigits(weightedEntry)))}</code>`
  );
  if (currentPrice && currentPrice > 0) {
    lines.push(`• <b>${isVi ? "Giá hiện tại" : "Current Price"}:</b> <code>${escapeHtml(currentPrice)}</code>`);
  }
  lines.push(
    `• <b>${isVi ? "Tổng P/L cặp này" : "Total Symbol P/L"}:</b> ${pnlEmoji} <b>${pnlSign}$${escapeHtml(Math.abs(totalNetPnl).toFixed(2))} USD</b>`
  );

  lines.push("");
  lines.push(
    `<b>📋 ${escapeHtml(isVi ? `CHI TIẾT CÁC VỊ THẾ (${positions.length})` : `OPEN ORDERS DETAILS (${positions.length})`)}:</b>`
  );

  const maxDisplay = 6;
  const displayPositions = positions.slice(0, maxDisplay);
  displayPositions.forEach((p, idx) => {
    const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
    const netP = (p.profit || 0) + (p.swap || 0) + (p.commission || 0);
    const pSign = netP >= 0 ? "+" : "-";
    const pPnlEmoji = netP >= 0 ? "🟩" : "🟥";
    const slText = p.sl > 0 ? escapeHtml(p.sl) : (isVi ? "Chưa đặt" : "None");
    const tpText = p.tp > 0 ? escapeHtml(p.tp) : (isVi ? "Chưa đặt" : "None");

    lines.push(
      `${idx + 1}. ${pEmoji} <b>${escapeHtml(p.type)}</b> <code>${escapeHtml(p.volume)}L</code> @ <code>${escapeHtml(p.openPrice)}</code> | SL: <code>${slText}</code> TP: <code>${tpText}</code>`
    );
    lines.push(
      `   └ P/L: ${pPnlEmoji} <b>${pSign}$${escapeHtml(Math.abs(netP).toFixed(2))}</b> (<code>#${escapeHtml(p.ticket)}</code>)`
    );
  });

  if (positions.length > maxDisplay) {
    lines.push(
      `<i>... ${isVi ? `và ${positions.length - maxDisplay} lệnh khác` : `and ${positions.length - maxDisplay} more orders`}</i>`
    );
  }

  // Account overview footer
  const totalAllPositionsCount = context?.allPositions?.length ?? positions.length;
  const totalAccountFloating =
    context?.account?.floatingProfit !== undefined
      ? context.account.floatingProfit
      : context?.allPositions
      ? context.allPositions.reduce((acc, p) => acc + (p.profit || 0) + (p.swap || 0) + (p.commission || 0), 0)
      : totalNetPnl;

  lines.push("");
  lines.push(`<b>💼 ${escapeHtml(isVi ? "TỔNG QUAN TÀI KHOẢN" : "ACCOUNT OVERVIEW")}</b>`);
  const tfSign = totalAccountFloating >= 0 ? "+" : "-";
  const tfEmoji = totalAccountFloating >= 0 ? "🟩" : "🟥";
  lines.push(
    `• <b>${isVi ? "Tổng Floating P/L" : "Total Floating P/L"}:</b> ${tfEmoji} <b>${tfSign}$${escapeHtml(Math.abs(totalAccountFloating).toFixed(2))} USD</b> (<code>${totalAllPositionsCount} ${isVi ? "lệnh" : "orders"}</code>)`
  );
  if (context?.account) {
    lines.push(
      `• <b>Balance:</b> <code>$${escapeHtml(context.account.balance.toFixed(2))}</code> | <b>Equity:</b> <code>$${escapeHtml(context.account.equity.toFixed(2))}</code>`
    );
  }

  let result = lines.join("\n");
  if (result.length > 1024) {
    result = result.slice(0, 1020) + "...";
  }
  return result;
}

/**
 * Format notification when a position is closed.
 * Distinguishes TakeProfit Hit, StopLoss Hit, and Manual Close with details & account metrics.
 */
export function formatTradeClosedMessage(
  config: TelegramNotificationConfig,
  trade: Mt5HistoryTrade | Mt5Position,
  account?: Mt5AccountSummary
): string {
  const isVi = config.language === "vi";
  const netProfit =
    (trade.profit || 0) + (trade.swap || 0) + (trade.commission || 0);

  const isBreakeven = Math.abs(netProfit) < 0.005;
  const isWin = netProfit >= 0.005;
  const isBuy = trade.type === "BUY";
  const typeText = isBuy ? "BUY (LONG)" : "SELL (SHORT)";
  const typeCircle = isBuy ? "🟢" : "🔴";

  const commentLower = ("comment" in trade && trade.comment ? trade.comment : "").toLowerCase();
  const closePrice = "closePrice" in trade ? (trade.closePrice || 0) : 0;
  const tp = ("tp" in trade && typeof trade.tp === "number") ? trade.tp : 0;
  const sl = ("sl" in trade && typeof trade.sl === "number") ? trade.sl : 0;

  let closeReason: "TP" | "SL" | "MANUAL" = "MANUAL";

  // MT5 puts [sl], [tp], or [so] (stop out) in the comment for automatic SL/TP executions.
  const isSlComment =
    /\[sl[\s\d.]*\]|^sl(\s+[\d.]+)?$|stop\s*loss|\[so[\s\d.]*\]|^so(\s+[\d.]+)?$|stop\s*out/i.test(
      commentLower
    );
  const isTpComment =
    /\[tp[\s\d.]*\]|^tp(\s+[\d.]+)?$|take\s*profit/i.test(commentLower);

  if (isSlComment && !isTpComment) {
    closeReason = "SL";
  } else if (isTpComment && !isSlComment) {
    closeReason = "TP";
  } else if (isSlComment && isTpComment) {
    closeReason = netProfit < 0 ? "SL" : "TP";
  } else {
    // If no explicit broker comment tag, determine strictly based on whether price actually reached or breached SL/TP:
    // For BUY: SL is hit if closePrice <= sl; TP is hit if closePrice >= tp
    // For SELL: SL is hit if closePrice >= sl; TP is hit if closePrice <= tp
    // Small float epsilon (1e-4) handles minor floating point differences without capturing manual early closes.
    const checkSlHit = (): boolean => {
      if (sl <= 0 || closePrice <= 0) return false;
      if (isBuy) {
        return closePrice <= sl + 0.0001;
      } else {
        return closePrice >= sl - 0.0001;
      }
    };

    const checkTpHit = (): boolean => {
      if (tp <= 0 || closePrice <= 0) return false;
      if (isBuy) {
        return closePrice >= tp - 0.0001;
      } else {
        return closePrice <= tp + 0.0001;
      }
    };

    if (netProfit < 0) {
      if (checkSlHit()) closeReason = "SL";
      else if (checkTpHit()) closeReason = "TP";
    } else {
      if (checkTpHit()) closeReason = "TP";
      else if (checkSlHit()) closeReason = "SL";
    }
  }

  let headerText = "";

  if (closeReason === "TP") {
    headerText = isVi
      ? "🎯 CHẠM TAKE PROFIT (TP HIT)"
      : "🎯 TAKE PROFIT (TP) HIT";
  } else if (closeReason === "SL") {
    headerText = isVi
      ? "🛑 CHẠM STOP LOSS (SL HIT)"
      : "🛑 STOP LOSS (SL) HIT";
  } else {
    headerText = isBreakeven
      ? isVi
        ? "⚖️ ĐÓNG VỊ THẾ THỦ CÔNG (BREAKEVEN)"
        : "⚖️ TRADE CLOSED MANUALLY (BREAKEVEN)"
      : isWin
      ? isVi
        ? "🎉 ĐÓNG VỊ THẾ THỦ CÔNG (CHỐT LÃI)"
        : "🎉 TRADE CLOSED MANUALLY (PROFIT)"
      : isVi
      ? "🔻 ĐÓNG VỊ THẾ THỦ CÔNG (CẮT LỖ)"
      : "🔻 TRADE CLOSED MANUALLY (LOSS)";
  }

  let lines: string[] = [];
  lines.push(`<b>${escapeHtml(headerText)}</b>`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(
    `• <b>${isVi ? "Cặp tiền" : "Symbol"}:</b> <code>${escapeHtml(trade.symbol)}</code> | <b>${isVi ? "Loại lệnh" : "Type"}:</b> ${typeCircle} <b>${escapeHtml(typeText)}</b>`
  );

  if (config.showVolume) {
    lines.push(`• <b>${isVi ? "Khối lượng" : "Volume"}:</b> <code>${escapeHtml(trade.volume)} Lot</code>`);
  }

  lines.push(`• <b>${isVi ? "Giá mở cửa" : "Open Price"}:</b> <code>${escapeHtml(trade.openPrice)}</code>`);

  if (config.showAtPriceClose && "closePrice" in trade && trade.closePrice) {
    lines.push(`• <b>${isVi ? "Giá đóng cửa" : "Close Price"}:</b> <code>${escapeHtml(trade.closePrice)}</code>`);
  }

  if (config.showProfitLossClose || config.showNetProfitLoss) {
    let formattedProfit = "";
    if (isBreakeven) {
      formattedProfit = `$0.00 (${escapeHtml(isVi ? "HÒA VỐN" : "BREAKEVEN")})`;
    } else if (isWin) {
      formattedProfit = `+$${escapeHtml(netProfit.toFixed(2))} (${escapeHtml(isVi ? "LÃI" : "PROFIT")})`;
    } else {
      formattedProfit = `-$${escapeHtml(Math.abs(netProfit).toFixed(2))} (${escapeHtml(isVi ? "LỖ" : "LOSS")})`;
    }

    const pnlEmoji = isBreakeven ? "⚪" : isWin ? "🟩" : "🟥";
    lines.push(
      `• <b>${isVi ? "Lợi nhuận ròng" : "Net Profit/Loss"}:</b> ${pnlEmoji} <b>${formattedProfit}</b>`
    );
  }

  if (config.showTradeId) {
    lines.push(`• <b>${isVi ? "Mã lệnh (Ticket)" : "Ticket ID"}:</b> <code>#${escapeHtml(trade.ticket)}</code>`);
  }

  const openTimeStr = "openTime" in trade ? trade.openTime : "";
  const closeTimeStr =
    "closeTime" in trade
      ? trade.closeTime
      : "openTime" in trade
      ? trade.openTime
      : "";

  if (closeTimeStr) {
    const timeFormatted =
      config.useLocalTimezone !== false
        ? formatToLocalDateTime(closeTimeStr)
        : closeTimeStr;
    lines.push(`• <b>${isVi ? "Thời gian đóng" : "Close Time"}:</b> <i>${escapeHtml(timeFormatted)}</i>`);
  }

  if (openTimeStr && closeTimeStr) {
    const durationStr = formatTradeDuration(openTimeStr, closeTimeStr, isVi);
    if (durationStr) {
      lines.push(
        `• <b>${escapeHtml(isVi ? "Thời gian giữ lệnh:" : "Holding Duration:")}</b> ⏱️ <i>${escapeHtml(durationStr)}</i>`
      );
    }
  }

  // Account summary metrics
  if (account && config.showAccountSummaryOnClose !== false) {
    lines.push("");
    lines.push(
      `<b>📋 ${escapeHtml(isVi ? "THÔNG TIN TÀI KHOẢN" : "ACCOUNT SUMMARY")}</b>`
    );
    lines.push(
      `• <b>Total Balance:</b> <code>$${escapeHtml(account.balance.toFixed(2))} USD</code>`
    );

    if (config.showTotalAccountPnl !== false) {
      const totalPnl =
        account.totalRealizedProfit !== undefined
          ? account.totalRealizedProfit
          : account.initialBalance
          ? account.balance - account.initialBalance
          : 0;

      const pnlSign = totalPnl >= 0 ? "+" : "-";
      const totalPnlEmoji = totalPnl >= 0 ? "🟩" : "🟥";
      lines.push(
        `• <b>Total Account P/L:</b> ${totalPnlEmoji} <b>${pnlSign}$${escapeHtml(Math.abs(totalPnl).toFixed(2))} USD</b>`
      );
    }
  }

  return lines.join("\n");
}

/**
 * Format SL/TP Modification notification.
 */
export function formatSlTpModifiedMessage(
  config: TelegramNotificationConfig,
  ticket: number,
  symbol: string,
  oldSl: number,
  newSl: number,
  oldTp: number,
  newTp: number
): string {
  const isVi = config.language === "vi";

  let lines: string[] = [];
  lines.push(
    `<b>⚙️ ${escapeHtml(isVi ? "CẬP NHẬT DỜI SL / TP" : "SL/TP MODIFIED")}</b>`
  );
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(
    `• <b>Symbol:</b> <code>${escapeHtml(symbol)}</code> | <b>Ticket:</b> <code>#${escapeHtml(ticket)}</code>`
  );

  if (oldSl !== newSl && config.showStopLoss) {
    lines.push(
      `• <b>SL:</b> <code>${escapeHtml(oldSl)}</code> ➔ <b><code>${escapeHtml(newSl)}</code></b>`
    );
  }

  if (oldTp !== newTp && config.showTakeProfit) {
    lines.push(
      `• <b>TP:</b> <code>${escapeHtml(oldTp)}</code> ➔ <b><code>${escapeHtml(newTp)}</code></b>`
    );
  }

  return lines.join("\n");
}

/**
 * Format Margin Call Alert message.
 */
export function formatMarginCallWarningMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary
): string {
  const isVi = config.language === "vi";
  const pnlSign = account.floatingProfit >= 0 ? "+" : "-";

  return [
    `<b>🚨 ${escapeHtml(
      isVi ? "CẢNH BÁO MỨC KÝ QUỸ (MARGIN WARNING)" : "MARGIN LEVEL WARNING"
    )}</b>`,
    `━━━━━━━━━━━━━━━━━━━━━`,
    `• <b>Account:</b> <code>#${escapeHtml(account.login)}</code> (${escapeHtml(account.broker)})`,
    `• <b>Margin Level:</b> 🔴 <b>${escapeHtml(account.marginLevel.toFixed(1))}%</b> (Cảnh báo: &lt;${escapeHtml(config.marginWarningThresholdPercent)}%)`,
    `• <b>Balance:</b> <code>$${escapeHtml(account.balance.toFixed(2))} USD</code>`,
    `• <b>Equity:</b> <code>$${escapeHtml(account.equity.toFixed(2))} USD</code>`,
    `• <b>Free Margin:</b> <code>$${escapeHtml(account.freeMargin.toFixed(2))} USD</code>`,
    `• <b>Floating P/L:</b> <code>${pnlSign}$${escapeHtml(Math.abs(account.floatingProfit).toFixed(2))} USD</code>`,
  ].join("\n");
}

/**
 * Format summary list of open positions.
 */
export function formatOpenPositionsSummaryMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary,
  positions: Mt5Position[]
): string {
  const isVi = config.language === "vi";

  let lines: string[] = [];
  lines.push(
    `<b>📊 ${escapeHtml(isVi ? "DANH SÁCH VỊ THẾ ĐANG MỞ" : "CURRENT OPEN POSITIONS SUMMARY")}</b>`
  );
  lines.push(
    `• <b>${isVi ? "Tài khoản" : "Account"}:</b> <code>#${escapeHtml(account.login)}</code>`
  );
  lines.push(
    `• <b>Equity:</b> <code>$${escapeHtml(account.equity.toFixed(2))} USD</code>`
  );
  lines.push(
    `• <b>${isVi ? "Tổng vị thế" : "Total Positions"}:</b> <code>${escapeHtml(positions.length)}</code>`
  );
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);

  if (positions.length === 0) {
    lines.push(
      `<i>${escapeHtml(isVi ? "Hiện tại không có vị thế nào đang mở." : "No open positions currently active.")}</i>`
    );
  } else {
    positions.forEach((p, idx) => {
      const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
      const pnlVal = p.profit ?? 0;
      const pnlSign = pnlVal >= 0 ? "+" : "-";
      const pnlEmoji = pnlVal >= 0 ? "🟩" : "🟥";
      const pnlStr = `${pnlSign}$${escapeHtml(Math.abs(pnlVal).toFixed(2))} USD`;

      const slStr = p.sl > 0 ? escapeHtml(p.sl) : (isVi ? "Chưa đặt" : "None");
      const tpStr = p.tp > 0 ? escapeHtml(p.tp) : (isVi ? "Chưa đặt" : "None");

      lines.push(
        `${idx + 1}. ${pEmoji} <b>${escapeHtml(p.symbol)}</b> (<b>${escapeHtml(p.type)}</b> <code>${escapeHtml(p.volume)} Lot</code> @ <code>${escapeHtml(p.openPrice)}</code>)`
      );
      lines.push(`   ├ <b>${isVi ? "P/L hiện tại" : "Current P/L"}:</b> ${pnlEmoji} <b>${pnlStr}</b>`);
      lines.push(`   ├ <b>SL:</b> <code>${slStr}</code> | <b>TP:</b> <code>${tpStr}</code>`);
      lines.push(`   └ <b>Ticket:</b> <code>#${escapeHtml(p.ticket)}</code>`);
      if (idx < positions.length - 1) lines.push("");
    });
  }

  return lines.join("\n");
}

/**
 * Format full account snapshot for manual push notification.
 * Includes account metrics, open positions summary, and recent history.
 */
export function formatAccountSnapshotMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary,
  positions: Mt5Position[],
  history: Mt5HistoryTrade[]
): string {
  const isVi = config.language === "vi";
  const now = formatToLocalDateTime(new Date().toISOString());

  const floatVal = account.floatingProfit ?? 0;
  const floatSign = floatVal >= 0 ? "+" : "-";
  const floatEmoji = floatVal >= 0 ? "🟩" : "🟥";

  const marginLvl = account.marginLevel ?? 0;
  const marginEmoji = marginLvl > 200 ? "🟢" : marginLvl > 100 ? "🟡" : "🔴";

  let lines: string[] = [];
  lines.push(`<b>📈 ${escapeHtml(isVi ? "BÁO CÁO TOÀN DIỆN TÀI KHOẢN MT5" : "MT5 ACCOUNT SNAPSHOT")}</b>`);
  lines.push(`🕒 <i>${escapeHtml(now)}</i>`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━`);

  // === ACCOUNT METRICS ===
  lines.push(`<b>📋 ${escapeHtml(isVi ? "THÔNG TIN TÀI KHOẢN" : "ACCOUNT INFO")}</b>`);
  lines.push(`• <b>${isVi ? "Tài khoản" : "Account"}:</b> <code>#${escapeHtml(account.login)}</code>${account.name ? ` (${escapeHtml(account.name)})` : ""}`);
  lines.push(`• <b>Broker / Server:</b> <code>${escapeHtml(account.broker || "—")} / ${escapeHtml(account.server || "—")}</code>`);
  lines.push(`• <b>${isVi ? "Loại tiền tệ" : "Currency"}:</b> <code>${escapeHtml(account.currency || "USD")}</code>`);
  lines.push("");

  lines.push(`<b>💰 ${escapeHtml(isVi ? "SỐ DƯ & QUYỀN SỞ HỮU" : "BALANCE & EQUITY")}</b>`);
  lines.push(`• <b>Balance:</b> <code>$${escapeHtml(account.balance.toFixed(2))} USD</code>`);
  lines.push(`• <b>Equity:</b> <code>$${escapeHtml(account.equity.toFixed(2))} USD</code>`);
  lines.push(`• <b>Floating P/L:</b> ${floatEmoji} <b>${floatSign}$${escapeHtml(Math.abs(floatVal).toFixed(2))} USD</b>`);
  lines.push(`• <b>Free Margin:</b> <code>$${escapeHtml(account.freeMargin.toFixed(2))} USD</code>`);
  lines.push(`• <b>Margin Level:</b> ${marginEmoji} <b>${escapeHtml(marginLvl.toFixed(2))}%</b>`);

  if (account.totalRealizedProfit !== undefined) {
    const realVal = account.totalRealizedProfit;
    const realSign = realVal >= 0 ? "+" : "-";
    const realEmoji = realVal >= 0 ? "🟩" : "🟥";
    lines.push(`• <b>Realized P/L:</b> ${realEmoji} <b>${realSign}$${escapeHtml(Math.abs(realVal).toFixed(2))} USD</b>`);
  }
  lines.push("");

  // === OPEN POSITIONS ===
  lines.push(`<b>📂 ${escapeHtml(isVi ? `VỊ THẾ ĐANG MỞ (${positions.length})` : `OPEN POSITIONS (${positions.length})`)}</b>`);

  if (positions.length === 0) {
    lines.push(`<i>${escapeHtml(isVi ? "Hiện tại không có vị thế nào đang mở." : "No open positions currently active.")}</i>`);
  } else {
    positions.forEach((p, idx) => {
      const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
      const pnlVal = p.profit ?? 0;
      const pnlSign = pnlVal >= 0 ? "+" : "-";
      const pnlEmoji = pnlVal >= 0 ? "🟩" : "🟥";
      const slStr = p.sl > 0 ? escapeHtml(p.sl) : "—";
      const tpStr = p.tp > 0 ? escapeHtml(p.tp) : "—";
      lines.push(
        `${idx + 1}. ${pEmoji} <b>${escapeHtml(p.symbol)}</b> <b>${escapeHtml(p.type)}</b> <code>${escapeHtml(p.volume)}L</code> @ <code>${escapeHtml(p.openPrice)}</code> | SL: <code>${slStr}</code> TP: <code>${tpStr}</code> | PnL: ${pnlEmoji} <b>${pnlSign}$${escapeHtml(Math.abs(pnlVal).toFixed(2))}</b>`
      );
    });
  }

  // === RECENT HISTORY (last 5) ===
  const recentHistory = [...history].slice(-5).reverse();
  if (recentHistory.length > 0) {
    lines.push("");
    lines.push(`<b>📜 ${escapeHtml(isVi ? `LỊCH SỬ GẦN ĐÂY (${recentHistory.length} lệnh)` : `RECENT HISTORY (${recentHistory.length})`)}</b>`);
    recentHistory.forEach((h, idx) => {
      const hEmoji = h.type === "BUY" ? "🟢" : "🔴";
      const netP = (h.profit || 0) + (h.swap || 0) + (h.commission || 0);
      const pnlSign = netP >= 0 ? "+" : "-";
      const pnlEmoji = netP >= 0 ? "🟩" : "🟥";
      const pnlStr = `${pnlSign}$${escapeHtml(Math.abs(netP).toFixed(2))} USD`;
      lines.push(
        `${idx + 1}. ${hEmoji} <b>${escapeHtml(h.symbol)}</b> ${escapeHtml(h.type)} <code>${escapeHtml(h.volume)}L</code> ➔ ${pnlEmoji} <b>${pnlStr}</b> <code>(#${escapeHtml(h.ticket)})</code>`
      );
    });
  }

  return lines.join("\n");
}

/**
 * Format combined Account Snapshot & Growth Curve Report message.
 * Merges full snapshot info, metrics, open positions, recent history, and performance stats into one complete Telegram message.
 */
export function formatAccountSnapshotGrowthMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary,
  overview: TradingOverviewData,
  positions: Mt5Position[] = [],
  history: Mt5HistoryTrade[] = []
): string {
  const isVi = (config.language || "vi") === "vi";
  const now = formatToLocalDateTime(account.lastUpdated, isVi);

  const floatVal = account.floatingProfit ?? 0;
  const floatSign = floatVal >= 0 ? "+" : "-";
  const floatEmoji = floatVal >= 0 ? "🟩" : "🟥";

  const marginLvl = account.marginLevel ?? 0;
  const marginEmoji = marginLvl >= 1000 ? "🟢" : marginLvl >= 500 ? "🟡" : "🔴";

  const netPnl = overview.netPnL ?? 0;
  const pnlSign = netPnl >= 0 ? "+" : "-";
  const pnlEmoji = netPnl >= 0 ? "🟩" : "🟥";
  const netPnlPercent = overview.netPnLChangePercent ?? 0;

  const winRate = overview.winRatePercent ?? 0;
  const wins = overview.winsCount ?? 0;
  const losses = overview.lossesCount ?? 0;
  const be = overview.beCount ?? 0;
  const profitFactor = overview.profitFactor ?? 1.0;
  const totalTrades = overview.tradingActivity?.totalTrades ?? (wins + losses + be);

  const peakPnl = overview.cumulativePnl?.peak ?? 0;
  const troughPnl = overview.cumulativePnl?.trough ?? 0;

  const buildMessage = (maxPositions: number, maxHistory: number): string => {
    const lines: string[] = [];
    lines.push(
      `<b>📈 ${escapeHtml(
        isVi
          ? "BÁO CÁO TOÀN DIỆN & TĂNG TRƯỞNG"
          : "ACCOUNT SNAPSHOT & GROWTH REPORT"
      )}</b>`
    );
    lines.push(
      `🕒 <i>${escapeHtml(now)}</i> • <code>#${escapeHtml(
        account.login
      )}</code>${account.name ? ` (${escapeHtml(account.name)})` : ""}`
    );
    lines.push(
      `🏢 ${escapeHtml(account.broker || "—")} / ${escapeHtml(
        account.server || "—"
      )}`
    );
    lines.push("");

    // === BALANCE & EQUITY ===
    lines.push(
      `<b>💰 ${escapeHtml(
        isVi ? "SỐ DƯ & QUYỀN SỞ HỮU" : "BALANCE & EQUITY"
      )}</b>`
    );
    lines.push(
      `• <b>Balance:</b> <code>$${escapeHtml(
        account.balance.toFixed(2)
      )}</code> | <b>Equity:</b> <code>$${escapeHtml(
        account.equity.toFixed(2)
      )}</code>`
    );
    lines.push(
      `• <b>Floating:</b> ${floatEmoji} <b>${floatSign}$${escapeHtml(
        Math.abs(floatVal).toFixed(2)
      )}</b> | <b>Free Margin:</b> <code>$${escapeHtml(
        account.freeMargin.toFixed(2)
      )}</code>`
    );
    lines.push(
      `• <b>Margin:</b> ${marginEmoji} <b>${escapeHtml(
        marginLvl.toFixed(1)
      )}%</b> | <b>Net PnL:</b> ${pnlEmoji} <b>${pnlSign}$${escapeHtml(
        Math.abs(netPnl).toFixed(2)
      )} (${netPnlPercent >= 0 ? "+" : ""}${escapeHtml(
        netPnlPercent.toFixed(2)
      )}%)</b>`
    );
    lines.push("");

    // === PERFORMANCE METRICS ===
    lines.push(
      `<b>🎯 ${escapeHtml(
        isVi ? "HIỆU SUẤT GIAO DỊCH" : "PERFORMANCE METRICS"
      )}</b>`
    );
    lines.push(
      `• <b>${isVi ? "Tỷ lệ thắng" : "Win Rate"}:</b> 🎯 <b>${escapeHtml(
        winRate.toFixed(1)
      )}%</b> (${wins}W/${losses}L/${be}BE) | <b>PF:</b> <b>${escapeHtml(
        profitFactor.toFixed(2)
      )}</b>`
    );
    lines.push(
      `• <b>Peak:</b> 🚀 <code>+$${escapeHtml(
        peakPnl.toFixed(2)
      )}</code> | <b>Max DD:</b> 📉 <code>$${escapeHtml(
        troughPnl.toFixed(2)
      )}</code> | <b>${isVi ? "Tổng" : "Total"}:</b> <code>${totalTrades}</code>`
    );

    // === OPEN POSITIONS ===
    lines.push("");
    lines.push(
      `<b>📂 ${escapeHtml(
        isVi
          ? `VỊ THẾ ĐANG MỞ (${positions.length})`
          : `OPEN POSITIONS (${positions.length})`
      )}</b>`
    );
    if (positions.length === 0) {
      lines.push(
        `<i>${escapeHtml(
          isVi
            ? "Không có vị thế nào đang mở."
            : "No open positions currently active."
        )}</i>`
      );
    } else {
      if (maxPositions === 0) {
        lines.push(
          `<i>${escapeHtml(
            isVi
              ? `${positions.length} vị thế đang hoạt động.`
              : `${positions.length} active positions.`
          )}</i>`
        );
      } else {
        const displayPos = positions.slice(0, maxPositions);
        displayPos.forEach((p, idx) => {
          const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
          const pnlV = p.profit ?? 0;
          const pSign = pnlV >= 0 ? "+" : "-";
          const pEmojiPnl = pnlV >= 0 ? "🟩" : "🟥";
          const pnlStr = `${pSign}$${escapeHtml(Math.abs(pnlV).toFixed(2))}`;
          const volStr = typeof p.volume === "number" ? Number(p.volume.toFixed(2)) : p.volume;
          lines.push(
            `${idx + 1}. ${pEmoji} <b>${escapeHtml(p.symbol)}</b> ${escapeHtml(
              p.type
            )} ${escapeHtml(volStr)}L | ${pEmojiPnl} <b>${pnlStr}</b>`
          );
        });
        if (positions.length > maxPositions) {
          lines.push(
            `<i>+ ${positions.length - maxPositions} ${
              isVi ? "vị thế khác..." : "more positions..."
            }</i>`
          );
        }
      }
    }

    // === RECENT HISTORY ===
    const recentHistory = [...history].slice(-maxHistory).reverse();
    if (recentHistory.length > 0) {
      lines.push("");
      lines.push(
        `<b>📜 ${escapeHtml(
          isVi
            ? `LỊCH SỬ GẦN ĐÂY (${recentHistory.length} lệnh)`
            : `RECENT HISTORY (${recentHistory.length})`
        )}</b>`
      );
      recentHistory.forEach((h, idx) => {
        const hEmoji = h.type === "BUY" ? "🟢" : "🔴";
        const netP = (h.profit || 0) + (h.swap || 0) + (h.commission || 0);
        const hSign = netP >= 0 ? "+" : "-";
        const hEmojiPnl = netP >= 0 ? "🟩" : "🟥";
        const pnlStr = `${hSign}$${escapeHtml(Math.abs(netP).toFixed(2))}`;
        const volStr = typeof h.volume === "number" ? Number(h.volume.toFixed(2)) : h.volume;
        lines.push(
          `${idx + 1}. ${hEmoji} <b>${escapeHtml(h.symbol)}</b> ${escapeHtml(
            h.type
          )} ${escapeHtml(volStr)}L ➔ ${hEmojiPnl} ${pnlStr}`
        );
      });
    }

    lines.push("");
    lines.push(
      `<i>${escapeHtml(
        isVi
          ? "Phân tích MT5 MCP."
          : "Real-time MT5 MCP."
      )}</i>`
    );

    return lines.join("\n");
  };

  // Ensure message fits nicely under Telegram photo caption 1024-character limit
  let maxP = Math.min(positions.length, 3);
  let maxH = Math.min(history.length, 5);
  let msg = buildMessage(maxP, maxH);

  while (msg.length > 1024 && (maxP > 0 || maxH > 1)) {
    if (maxP >= maxH && maxP > 0) {
      maxP--;
    } else if (maxH > 1) {
      maxH--;
    }
    msg = buildMessage(maxP, maxH);
  }

  if (msg.length > 1024) {
    msg = buildMessage(1, 1);
  }
  if (msg.length > 1024) {
    msg = buildMessage(0, 0);
  }
  return msg;
}

export function formatAccountGrowthMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary,
  overview: TradingOverviewData,
  positions: Mt5Position[] = [],
  history: Mt5HistoryTrade[] = []
): string {
  // Directly delegate to the complete unified snapshot & growth report formatter
  return formatAccountSnapshotGrowthMessage(config, account, overview, positions, history);
}


export function formatTestMessage(config: TelegramNotificationConfig): string {
  const isVi = config.language === "vi";

  return [
    `<b>🔔 ${escapeHtml(
      isVi
        ? "KIỂM TRA KẾT NỐI BOT TELEGRAM"
        : "TELEGRAM BOT CONNECTION TEST"
    )}</b>`,
    `<i>${escapeHtml(
      isVi
        ? "Chúc mừng! Kết nối Telegram Bot của bạn đang hoạt động chính xác."
        : "Congratulations! Your Telegram Bot connection is working properly."
    )}</i>`,
    `━━━━━━━━━━━━━━━━━━━━━`,
    `• <b>${isVi ? "Hệ thống" : "System"}:</b> <code>Chat Lab MT5 Monitor</code>`,
    `• <b>${isVi ? "Ngôn ngữ" : "Language"}:</b> <code>${escapeHtml(config.language)}</code>`,
    `• <b>${isVi ? "Thông báo mở lệnh" : "Notify Opening"}:</b> <code>${escapeHtml(config.notifyTradeOpening ? (isVi ? "BẬT" : "YES") : (isVi ? "TẮT" : "NO"))}</code>`,
    `• <b>${isVi ? "Thông báo đóng lệnh" : "Notify Closing"}:</b> <code>${escapeHtml(config.notifyTradeClosing ? (isVi ? "BẬT" : "YES") : (isVi ? "TẮT" : "NO"))}</code>`,
    `• <b>${isVi ? "Ngưỡng cảnh báo Margin" : "Margin Warning Threshold"}:</b> <code>${escapeHtml(config.marginWarningThresholdPercent)}%</code>`,
    `• <b>${isVi ? "Trạng thái" : "Status"}:</b> 🟩 <b>${escapeHtml(isVi ? "HOẠT ĐỘNG TỐT" : "ONLINE & READY")}</b>`,
  ].join("\n");
}
