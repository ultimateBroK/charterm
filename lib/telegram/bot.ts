import { Bot } from "grammy";
import type {
  TelegramNotificationConfig,
  Mt5Position,
  Mt5HistoryTrade,
  Mt5AccountSummary,
} from "@/lib/mt5/types";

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
 * Formats MT5 datetime string (e.g. "2026.08.09 11:25:17" or ISO string) to standardized local time (Asia/Ho_Chi_Minh / UTC+7).
 */
export function formatToLocalDateTime(timeInput?: string): string {
  if (!timeInput) return new Date().toLocaleString("en-GB");

  try {
    const trimmed = timeInput.trim();
    // Check if format is "YYYY.MM.DD HH:mm:ss" from MT5 server (EET / UTC+3 in summer)
    if (/^\d{4}\.\d{2}\.\d{2}\s\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
      const parts = trimmed.split(/[\s.:]/);
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const hour = parseInt(parts[3], 10);
      const min = parseInt(parts[4], 10);
      const sec = parseInt(parts[5], 10);

      // Convert MT5 EET (UTC+3) to UTC: subtract 3 hours
      const utcDate = new Date(Date.UTC(year, month, day, hour - 3, min, sec));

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

      return `${localStr} (UTC+7)`;
    }

    // Standard ISO string or timestamp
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

      return `${localStr} (UTC+7)`;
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

    if (days > 0) {
      return isVi
        ? `${days} ngày ${hours} giờ ${mins} phút`
        : `${days}d ${hours}h ${mins}m`;
    }
    if (hours > 0) {
      return isVi
        ? `${hours} giờ ${mins} phút ${secs} giây`
        : `${hours}h ${mins}m ${secs}s`;
    }
    if (mins > 0) {
      return isVi ? `${mins} phút ${secs} giây` : `${mins}m ${secs}s`;
    }
    return isVi ? `${secs} giây` : `${secs}s`;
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
 * Sends a raw message to Telegram using grammY Bot SDK.
 * Uses HTML parse_mode to support animated <tg-emoji> tags.
 */
export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  if (!botToken || !chatId) {
    return { success: false, error: "Bot token or Chat ID missing" };
  }

  try {
    const bot = new Bot(botToken);
    const res = await bot.api.sendMessage(chatId, text, { parse_mode: "HTML" });
    return { success: true, messageId: res.message_id };
  } catch (err: any) {
    // Fallback attempt: strip HTML tags and retry as plain text
    try {
      const bot = new Bot(botToken);
      const plainText = text.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
      const res = await bot.api.sendMessage(chatId, plainText);
      return { success: true, messageId: res.message_id };
    } catch (fallbackErr: any) {
      return {
        success: false,
        error: err?.message || fallbackErr?.message || "Telegram API call failed",
      };
    }
  }
}

/**
 * Broadcasts a message to multiple Telegram chat IDs / channel IDs.
 * Enforces rate limiting between chat ID sends to prevent Telegram HTTP 429.
 */
export async function sendTelegramMessageToAll(
  botToken: string,
  chatIds: string[],
  text: string
): Promise<{
  success: boolean;
  messageIdMap: Map<string, number>;
  errors?: string[];
}> {
  if (!botToken || !chatIds || chatIds.length === 0) {
    return {
      success: false,
      messageIdMap: new Map(),
      errors: ["Bot token or Chat IDs missing"],
    };
  }

  const messageIdMap = new Map<string, number>();
  const errors: string[] = [];
  let atLeastOneSuccess = false;

  for (let i = 0; i < chatIds.length; i++) {
    const chatId = chatIds[i];
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 1100));
    }
    const res = await sendTelegramMessage(botToken, chatId, text);
    if (res.success) {
      atLeastOneSuccess = true;
      if (res.messageId) {
        messageIdMap.set(chatId, res.messageId);
      }
    } else if (res.error) {
      errors.push(`Chat ${chatId}: ${res.error}`);
    }
  }

  return {
    success: atLeastOneSuccess,
    messageIdMap,
    errors: errors.length > 0 ? errors : undefined,
  };
}

/**
 * Edits an existing Telegram message in place when TP/SL is modified.
 * Uses HTML parse_mode to support animated <tg-emoji> tags.
 */
export async function editTelegramMessage(
  botToken: string,
  chatId: string,
  messageId: number,
  text: string
): Promise<{ success: boolean; error?: string }> {
  if (!botToken || !chatId || !messageId) {
    return { success: false, error: "Missing parameters for message edit" };
  }

  try {
    const bot = new Bot(botToken);
    await bot.api.editMessageText(chatId, messageId, text, { parse_mode: "HTML" });
    return { success: true };
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    if (errMsg.includes("message is not modified")) {
      // Content is identical, edit is considered successful
      return { success: true };
    }

    // Only fallback if HTML parsing actually failed — strip tags and retry
    try {
      const bot = new Bot(botToken);
      const plainText = text.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
      await bot.api.editMessageText(chatId, messageId, plainText);
      return { success: true };
    } catch (fallbackErr: any) {
      return {
        success: false,
        error: err?.message || fallbackErr?.message || "Telegram API editMessageText failed",
      };
    }
  }
}

/**
 * Format notification when a new position is opened.
 * Clearly distinguishes BUY (LONG) vs SELL (SHORT).
 * Uses animated emoji via <tg-emoji> with HTML parse_mode.
 */
export function formatTradeOpenedMessage(
  config: TelegramNotificationConfig,
  position: Mt5Position
): string {
  const isVi = config.language === "vi";
  const isBuy = position.type === "BUY";
  const typeText = isBuy ? "BUY (LONG)" : "SELL (SHORT)";

  // Header emoji based on trade direction
  const headerAnimEmoji = isBuy ? "📈 🚀" : "📉 🔥";
  const typeCircle = isBuy ? "🟢" : "🔴";

  const headerText = isVi
    ? `MỞ VỊ THẾ ${isBuy ? "MUA (LONG)" : "BÁN (SHORT)"}`
    : `NEW ${typeText} TRADE OPENED`;

  let lines: string[] = [];
  lines.push(
    `${config.showEmoji ? `${headerAnimEmoji} ` : ""}<b>${escapeHtml(headerText)}</b>`
  );
  lines.push(
    `<b>Symbol:</b> ${escapeHtml(position.symbol)} | <b>Type:</b> ${typeCircle} <b>${escapeHtml(typeText)}</b>`
  );

  if (config.showVolume) {
    lines.push(`<b>Volume:</b> ${escapeHtml(position.volume)} Lot`);
  }

  lines.push(`<b>Open Price:</b> ${escapeHtml(position.openPrice)}`);

  if (config.showStopLoss) {
    const slText =
      position.sl > 0
        ? escapeHtml(position.sl)
        : `<i>${escapeHtml(isVi ? "Chưa đặt" : "None")}</i>`;
    lines.push(`<b>Stop Loss:</b> ${slText}`);
  }

  if (config.showTakeProfit) {
    const tpText =
      position.tp > 0
        ? escapeHtml(position.tp)
        : `<i>${escapeHtml(isVi ? "Chưa đặt" : "None")}</i>`;
    lines.push(`<b>Take Profit:</b> ${tpText}`);
  }

  if (config.showTradeId) {
    lines.push(`<b>Ticket ID:</b> #${escapeHtml(position.ticket)}`);
  }

  if (config.showComment && position.comment) {
    lines.push(`<b>Comment:</b> ${escapeHtml(position.comment)}`);
  }

  const timeFormatted =
    config.useLocalTimezone !== false
      ? formatToLocalDateTime(position.openTime)
      : position.openTime;
  lines.push(`<b>Open Time:</b> ${escapeHtml(timeFormatted)}`);
  return lines.join("\n");
}

/**
 * Format notification when a position is closed.
 * Includes holding duration and account metrics.
 * Uses animated emoji via <tg-emoji> with HTML parse_mode.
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

  // Result emoji based on outcome
  const resultAnimEmoji = config.showEmoji
    ? isBreakeven
      ? "⚪ ⚖️ "
      : isWin
      ? "✅ 💰 "
      : "❌ 🔻 "
    : "";

  const headerText = isBreakeven
    ? isVi
      ? "ĐÓNG VỊ THẾ - HÒA VỐN (BREAKEVEN) ⚖️"
      : "TRADE CLOSED - BREAKEVEN ⚖️"
    : isWin
    ? isVi
      ? "ĐÓNG VỊ THẾ - CHỐT LÃI (PROFIT) 🎉"
      : "TRADE CLOSED - PROFIT (WIN) 🎉"
    : isVi
    ? "ĐÓNG VỊ THẾ - CẮT LỖ (LOSS) 🔻"
    : "TRADE CLOSED - LOSS 🔻";

  const typeCircle = isBuy ? "🟢" : "🔴";

  let lines: string[] = [];
  lines.push(`${resultAnimEmoji}<b>${escapeHtml(headerText)}</b>`);
  lines.push(
    `<b>Symbol:</b> ${escapeHtml(trade.symbol)} | <b>Type:</b> ${typeCircle} <b>${escapeHtml(typeText)}</b>`
  );

  if (config.showVolume) {
    lines.push(`<b>Volume:</b> ${escapeHtml(trade.volume)} Lot`);
  }

  lines.push(`<b>Open Price:</b> ${escapeHtml(trade.openPrice)}`);

  if (config.showAtPriceClose && "closePrice" in trade && trade.closePrice) {
    lines.push(`<b>Close Price:</b> ${escapeHtml(trade.closePrice)}`);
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
      `<b>Net Profit/Loss:</b> ${pnlEmoji} <b>${formattedProfit}</b>`
    );
  }

  if (config.showTradeId) {
    lines.push(`<b>Ticket ID:</b> #${escapeHtml(trade.ticket)}`);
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
    lines.push(`<b>Close Time:</b> ${escapeHtml(timeFormatted)}`);
  }

  if (openTimeStr && closeTimeStr) {
    const durationStr = formatTradeDuration(openTimeStr, closeTimeStr, isVi);
    if (durationStr) {
      lines.push(
        `<b>${escapeHtml(isVi ? "Thời gian giữ lệnh:" : "Holding Duration:")}</b> ⏱️ ${escapeHtml(durationStr)}`
      );
    }
  }

  // Account summary metrics requested by user
  if (account && config.showAccountSummaryOnClose !== false) {
    lines.push("");
    lines.push(
      `<b>📋 ${escapeHtml(isVi ? "THÔNG TIN TÀI KHOẢN" : "ACCOUNT SUMMARY")}</b>`
    );
    lines.push(
      `• <b>Total Balance:</b> $${escapeHtml(account.balance.toFixed(2))}`
    );

    if (config.showTotalAccountPnl !== false) {
      const totalPnl =
        account.totalRealizedProfit !== undefined
          ? account.totalRealizedProfit
          : account.initialBalance
          ? account.balance - account.initialBalance
          : 0;

      const formattedTotalPnl =
        totalPnl >= 0
          ? `+$${escapeHtml(totalPnl.toFixed(2))}`
          : `-$${escapeHtml(Math.abs(totalPnl).toFixed(2))}`;
      const totalPnlEmoji = totalPnl >= 0 ? "🟩" : "🟥";
      lines.push(
        `• <b>Total Account P/L:</b> ${totalPnlEmoji} <b>${formattedTotalPnl}</b>`
      );
    }
  }

  return lines.join("\n");
}

/**
 * Format SL/TP Modification notification.
 * Uses animated gear emoji via <tg-emoji>.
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
  const emoji = config.showEmoji ? "⚙️ 📝 " : "";

  let lines: string[] = [];
  lines.push(
    `${emoji}<b>${escapeHtml(isVi ? "CẬP NHẬT DỜI SL / TP" : "SL/TP MODIFIED")}</b>`
  );
  lines.push(
    `<b>Symbol:</b> ${escapeHtml(symbol)} | <b>Ticket:</b> #${escapeHtml(ticket)}`
  );

  if (oldSl !== newSl && config.showStopLoss) {
    lines.push(
      `<b>SL:</b> ${escapeHtml(oldSl)} ➡️ <b>${escapeHtml(newSl)}</b>`
    );
  }

  if (oldTp !== newTp && config.showTakeProfit) {
    lines.push(
      `<b>TP:</b> ${escapeHtml(oldTp)} ➡️ <b>${escapeHtml(newTp)}</b>`
    );
  }

  return lines.join("\n");
}

/**
 * Format Margin Call Alert message.
 * Uses animated alarm/warning emoji via <tg-emoji>.
 */
export function formatMarginCallWarningMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary
): string {
  const isVi = config.language === "vi";
  const emoji = config.showEmoji ? "🚨 ⚠️ " : "";

  return [
    `${emoji}<b>${escapeHtml(
      isVi ? "CẢNH BÁO MỨC KÝ QUỸ (MARGIN WARNING)" : "MARGIN LEVEL WARNING"
    )}</b>`,
    `<b>Account:</b> #${escapeHtml(account.login)} (${escapeHtml(account.broker)})`,
    `<b>Margin Level:</b> <b>${escapeHtml(account.marginLevel.toFixed(1))}%</b> (Ngưỡng cảnh báo: ${escapeHtml(config.marginWarningThresholdPercent)}%)`,
    `<b>Balance:</b> $${escapeHtml(account.balance.toFixed(2))}`,
    `<b>Equity:</b> $${escapeHtml(account.equity.toFixed(2))}`,
    `<b>Free Margin:</b> $${escapeHtml(account.freeMargin.toFixed(2))}`,
    `<b>Floating P/L:</b> $${escapeHtml(account.floatingProfit.toFixed(2))}`,
  ].join("\n");
}

/**
 * Format summary list of open positions.
 * Uses animated chart emoji via <tg-emoji>.
 */
export function formatOpenPositionsSummaryMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary,
  positions: Mt5Position[]
): string {
  const isVi = config.language === "vi";
  const emoji = config.showEmoji ? "📊 📋 " : "";

  let lines: string[] = [];
  lines.push(
    `${emoji}<b>${escapeHtml(isVi ? "DANH SÁCH VỊ THẾ ĐANG MỞ" : "CURRENT OPEN POSITIONS")}</b>`
  );
  lines.push(
    `<b>Account:</b> #${escapeHtml(account.login)} | <b>Equity:</b> $${escapeHtml(account.equity.toFixed(2))}`
  );
  lines.push(`<b>Total Positions:</b> ${escapeHtml(positions.length)}`);
  lines.push("");

  if (positions.length === 0) {
    lines.push(
      `<i>${escapeHtml(isVi ? "Không có vị thế nào đang mở." : "No open positions.")}</i>`
    );
  } else {
    positions.forEach((p, idx) => {
      const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
      const pnlStr =
        p.profit >= 0
          ? `+$${escapeHtml(p.profit.toFixed(2))}`
          : `-$${escapeHtml(Math.abs(p.profit).toFixed(2))}`;
      lines.push(
        `${idx + 1}. ${pEmoji} <b>${escapeHtml(p.symbol)}</b> ${escapeHtml(p.type)} ${escapeHtml(p.volume)} Lot @ ${escapeHtml(p.openPrice)} | PnL: <b>${pnlStr}</b> (ID: #${escapeHtml(p.ticket)})`
      );
    });
  }

  return lines.join("\n");
}

/**
 * Format full account snapshot for manual push notification.
 * Includes account metrics, open positions summary, and recent history.
 * Uses animated emoji via <tg-emoji>.
 */
export function formatAccountSnapshotMessage(
  config: TelegramNotificationConfig,
  account: Mt5AccountSummary,
  positions: Mt5Position[],
  history: Mt5HistoryTrade[]
): string {
  const isVi = config.language === "vi";
  const emoji = config.showEmoji ? "📊 🏦 " : "";
  const now = formatToLocalDateTime(new Date().toISOString());

  const floatSign = account.floatingProfit >= 0 ? "+" : "-";
  const floatAbs = Math.abs(account.floatingProfit).toFixed(2);
  const floatEmoji = account.floatingProfit >= 0 ? "🟩" : "🟥";

  const marginLvl = account.marginLevel ?? 0;
  const marginEmoji = marginLvl > 200 ? "🟢" : marginLvl > 100 ? "🟡" : "🔴";

  let lines: string[] = [];
  lines.push(`${emoji}<b>${escapeHtml(isVi ? "BÁO CÁO NHANH TÀI KHOẢN MT5" : "MT5 ACCOUNT SNAPSHOT")}</b>`);
  lines.push(`<i>${escapeHtml(now)}</i>`);
  lines.push("");

  // === ACCOUNT METRICS ===
  lines.push(`<b>${escapeHtml(isVi ? "📋 THÔNG TIN TÀI KHOẢN" : "📋 ACCOUNT INFO")}</b>`);
  lines.push(`• <b>Account:</b> #${escapeHtml(account.login)}${account.name ? ` (${escapeHtml(account.name)})` : ""}`);
  lines.push(`• <b>Broker/Server:</b> ${escapeHtml(account.broker || "—")} / ${escapeHtml(account.server || "—")}`);
  lines.push(`• <b>Currency:</b> ${escapeHtml(account.currency || "USD")}`);
  lines.push("");

  lines.push(`<b>${escapeHtml(isVi ? "💰 SỐ DƯ & EQUITY" : "💰 BALANCE & EQUITY")}</b>`);
  lines.push(`• <b>Balance:</b> $${escapeHtml(account.balance.toFixed(2))}`);
  lines.push(`• <b>Equity:</b> $${escapeHtml(account.equity.toFixed(2))}`);
  lines.push(`• <b>Floating P/L:</b> ${floatEmoji} <b>${floatSign}$${escapeHtml(floatAbs)}</b>`);
  lines.push(`• <b>Free Margin:</b> $${escapeHtml(account.freeMargin.toFixed(2))}`);
  lines.push(`• <b>Margin Level:</b> ${marginEmoji} ${escapeHtml(marginLvl.toFixed(2))}%`);

  if (account.totalRealizedProfit !== undefined) {
    const realSign = account.totalRealizedProfit >= 0 ? "+" : "-";
    const realAbs = Math.abs(account.totalRealizedProfit).toFixed(2);
    const realEmoji = account.totalRealizedProfit >= 0 ? "🟩" : "🟥";
    lines.push(`• <b>Realized P/L:</b> ${realEmoji} <b>${realSign}$${escapeHtml(realAbs)}</b>`);
  }
  lines.push("");

  // === OPEN POSITIONS ===
  lines.push(`<b>${escapeHtml(isVi ? `📂 VỊ THẾ ĐANG MỞ (${positions.length})` : `📂 OPEN POSITIONS (${positions.length})`)}</b>`);

  if (positions.length === 0) {
    lines.push(`<i>${escapeHtml(isVi ? "Không có vị thế nào." : "No open positions.")}</i>`);
  } else {
    positions.forEach((p, idx) => {
      const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
      const pnlStr =
        p.profit >= 0
          ? `+$${escapeHtml(p.profit.toFixed(2))}`
          : `-$${escapeHtml(Math.abs(p.profit).toFixed(2))}`;
      const slStr = p.sl > 0 ? escapeHtml(p.sl) : "—";
      const tpStr = p.tp > 0 ? escapeHtml(p.tp) : "—";
      lines.push(
        `${idx + 1}. ${pEmoji} <b>${escapeHtml(p.symbol)}</b> ${escapeHtml(p.type)} ${escapeHtml(p.volume)}L @ ${escapeHtml(p.openPrice)} | SL: ${slStr} TP: ${tpStr} | PnL: <b>${pnlStr}</b>`
      );
    });
  }

  // === RECENT HISTORY (last 5) ===
  const recentHistory = [...history].slice(-5).reverse();
  if (recentHistory.length > 0) {
    lines.push("");
    lines.push(`<b>${escapeHtml(isVi ? `📜 LỊCH SỬ GẦN ĐÂY (${recentHistory.length} lệnh)` : `📜 RECENT HISTORY (${recentHistory.length})`)}</b>`);
    recentHistory.forEach((h, idx) => {
      const hEmoji = h.type === "BUY" ? "🟢" : "🔴";
      const netP = (h.profit || 0) + (h.swap || 0) + (h.commission || 0);
      const isBreakeven = Math.abs(netP) < 0.005;
      const isWin = netP >= 0.005;
      const resultEmoji = isBreakeven ? "⚪" : isWin ? "✅" : "❌";
      const pnlStr = isBreakeven
        ? `$0.00`
        : isWin
        ? `+$${escapeHtml(netP.toFixed(2))}`
        : `-$${escapeHtml(Math.abs(netP).toFixed(2))}`;
      lines.push(
        `${idx + 1}. ${hEmoji} ${resultEmoji} <b>${escapeHtml(h.symbol)}</b> ${escapeHtml(h.type)} ${escapeHtml(h.volume)}L | <b>${pnlStr}</b> (ID: #${escapeHtml(h.ticket)})`
      );
    });
  }

  return lines.join("\n");
}

export function formatTestMessage(config: TelegramNotificationConfig): string {
  const isVi = config.language === "vi";
  const emoji = config.showEmoji ? "🚀 🔔 " : "";

  return [
    `${emoji}<b>${escapeHtml(
      isVi
        ? "THÔNG BÁO THỬ NGHIỆM TỪ CHAT LAB MT5 MONITOR"
        : "TEST NOTIFICATION FROM CHAT LAB MT5 MONITOR"
    )}</b>`,
    `<i>${escapeHtml(
      isVi
        ? "Chúc mừng! Kết nối Telegram Bot của bạn đã hoạt động chính xác."
        : "Congratulations! Your Telegram Bot connection is working correctly."
    )}</i>`,
    `<b>Language:</b> ${escapeHtml(config.language)}`,
    `<b>Notify Opening:</b> ${escapeHtml(config.notifyTradeOpening ? "YES" : "NO")}`,
    `<b>Notify Closing:</b> ${escapeHtml(config.notifyTradeClosing ? "YES" : "NO")}`,
    `<b>Margin Warning Threshold:</b> ${escapeHtml(config.marginWarningThresholdPercent)}%`,
  ].join("\n");
}
