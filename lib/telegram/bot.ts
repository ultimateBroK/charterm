import { Bot } from "grammy";
import type {
  TelegramNotificationConfig,
  Mt5Position,
  Mt5HistoryTrade,
  Mt5AccountSummary,
} from "@/lib/mt5/types";

/**
 * Escapes special MarkdownV2 characters for Telegram API.
 */
export function escapeMarkdownV2(text: string | number): string {
  const str = String(text);
  return str.replace(/[_*[\]()~`>#+\-=|{}.!]/g, "\\$&");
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
 * Sends a raw message to Telegram using grammY Bot SDK.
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
    const res = await bot.api.sendMessage(chatId, text, { parse_mode: "MarkdownV2" });
    return { success: true, messageId: res.message_id };
  } catch (err: any) {
    // Fallback attempt without Markdown formatting if Markdown parsing failed
    try {
      const bot = new Bot(botToken);
      const plainText = text.replace(/\\/g, "");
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
 * Edits an existing Telegram message in place when TP/SL is modified.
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
    await bot.api.editMessageText(chatId, messageId, text, { parse_mode: "MarkdownV2" });
    return { success: true };
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    if (errMsg.includes("message is not modified")) {
      // Content is identical, edit is considered successful
      return { success: true };
    }

    // Only fallback if MarkdownV2 syntax actually failed
    try {
      const bot = new Bot(botToken);
      const plainText = text.replace(/\\/g, "");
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
 */
export function formatTradeOpenedMessage(
  config: TelegramNotificationConfig,
  position: Mt5Position
): string {
  const isVi = config.language === "vi";
  const isBuy = position.type === "BUY";
  const typeText = isBuy ? "BUY (LONG)" : "SELL (SHORT)";
  const typeEmoji = isBuy ? "🟢 📈" : "🔴 📉";

  let lines: string[] = [];
  const headerText = isVi
    ? `MỞ VỊ THẾ ${isBuy ? "MUA (LONG)" : "BÁN (SHORT)"}`
    : `NEW ${typeText} TRADE OPENED`;

  lines.push(
    `${config.showEmoji ? `${typeEmoji} ` : ""}*${escapeMarkdownV2(headerText)}*`
  );
  lines.push(
    `*Symbol:* ${escapeMarkdownV2(position.symbol)} \\| *Type:* ${
      isBuy ? "🟢" : "🔴"
    } *${escapeMarkdownV2(typeText)}*`
  );

  if (config.showVolume) {
    lines.push(`*Volume:* ${escapeMarkdownV2(position.volume)} Lot`);
  }

  lines.push(`*Open Price:* ${escapeMarkdownV2(position.openPrice)}`);

  if (config.showStopLoss) {
    const slText =
      position.sl > 0
        ? escapeMarkdownV2(position.sl)
        : `_${escapeMarkdownV2(isVi ? "Chưa đặt" : "None")}_`;
    lines.push(`*Stop Loss:* ${slText}`);
  }

  if (config.showTakeProfit) {
    const tpText =
      position.tp > 0
        ? escapeMarkdownV2(position.tp)
        : `_${escapeMarkdownV2(isVi ? "Chưa đặt" : "None")}_`;
    lines.push(`*Take Profit:* ${tpText}`);
  }

  if (config.showTradeId) {
    lines.push(`*Ticket ID:* \\#${escapeMarkdownV2(position.ticket)}`);
  }

  if (config.showComment && position.comment) {
    lines.push(`*Comment:* ${escapeMarkdownV2(position.comment)}`);
  }

  const timeFormatted =
    config.useLocalTimezone !== false
      ? formatToLocalDateTime(position.openTime)
      : position.openTime;
  lines.push(`*Open Time:* ${escapeMarkdownV2(timeFormatted)}`);
  return lines.join("\n");
}

/**
 * Format notification when a position is closed.
 * Includes holding duration and account metrics.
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

  const headerEmoji = config.showEmoji
    ? isBreakeven
      ? "⚪ ⚖️ "
      : isWin
      ? "✅ 🟩 "
      : "❌ 🟥 "
    : "";

  let lines: string[] = [];
  lines.push(`${headerEmoji}*${escapeMarkdownV2(headerText)}*`);
  lines.push(
    `*Symbol:* ${escapeMarkdownV2(trade.symbol)} \\| *Type:* ${
      isBuy ? "🟢" : "🔴"
    } *${escapeMarkdownV2(typeText)}*`
  );

  if (config.showVolume) {
    lines.push(`*Volume:* ${escapeMarkdownV2(trade.volume)} Lot`);
  }

  lines.push(`*Open Price:* ${escapeMarkdownV2(trade.openPrice)}`);

  if (config.showAtPriceClose && "closePrice" in trade && trade.closePrice) {
    lines.push(`*Close Price:* ${escapeMarkdownV2(trade.closePrice)}`);
  }

  if (config.showProfitLossClose || config.showNetProfitLoss) {
    let formattedProfit = "";
    if (isBreakeven) {
      formattedProfit = `$0.00 \\(${escapeMarkdownV2(isVi ? "HÒA VỐN" : "BREAKEVEN")}\\)`;
    } else if (isWin) {
      formattedProfit = `\\+$${escapeMarkdownV2(netProfit.toFixed(2))} \\(${escapeMarkdownV2(isVi ? "LÃI" : "PROFIT")}\\)`;
    } else {
      formattedProfit = `\\-$${escapeMarkdownV2(Math.abs(netProfit).toFixed(2))} \\(${escapeMarkdownV2(isVi ? "LỖ" : "LOSS")}\\)`;
    }

    const pnlEmoji = isBreakeven ? "⚪" : isWin ? "🟩" : "🟥";
    lines.push(
      `*Net Profit/Loss:* ${pnlEmoji} *${formattedProfit}*`
    );
  }

  if (config.showTradeId) {
    lines.push(`*Ticket ID:* \\#${escapeMarkdownV2(trade.ticket)}`);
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
    lines.push(`*Close Time:* ${escapeMarkdownV2(timeFormatted)}`);
  }

  if (openTimeStr && closeTimeStr) {
    const durationStr = formatTradeDuration(openTimeStr, closeTimeStr, isVi);
    if (durationStr) {
      lines.push(
        `*${escapeMarkdownV2(
          isVi ? "Thời gian giữ lệnh:" : "Holding Duration:"
        )}* ⏱️ ${escapeMarkdownV2(durationStr)}`
      );
    }
  }

  // Account summary metrics requested by user
  if (account && config.showAccountSummaryOnClose !== false) {
    lines.push("");
    lines.push(
      `*${escapeMarkdownV2(isVi ? "THÔNG TIN TÀI KHOẢN" : "ACCOUNT SUMMARY")}*`
    );
    lines.push(
      `• *Total Balance:* $${escapeMarkdownV2(account.balance.toFixed(2))}`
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
          ? `\\+$${escapeMarkdownV2(totalPnl.toFixed(2))}`
          : `\\-$${escapeMarkdownV2(Math.abs(totalPnl).toFixed(2))}`;
      lines.push(
        `• *Total Account P/L:* ${
          totalPnl >= 0 ? "🟩" : "🟥"
        } *${formattedTotalPnl}*`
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
  const emoji = config.showEmoji ? "⚙️ 📝 " : "";

  let lines: string[] = [];
  lines.push(
    `${emoji}*${escapeMarkdownV2(
      isVi ? "CẬP NHẬT DỜI SL / TP" : "SL/TP MODIFIED"
    )}*`
  );
  lines.push(
    `*Symbol:* ${escapeMarkdownV2(symbol)} \\| *Ticket:* \\#${escapeMarkdownV2(
      ticket
    )}`
  );

  if (oldSl !== newSl && config.showStopLoss) {
    lines.push(
      `*SL:* ${escapeMarkdownV2(oldSl)} ➡️ *${escapeMarkdownV2(newSl)}*`
    );
  }

  if (oldTp !== newTp && config.showTakeProfit) {
    lines.push(
      `*TP:* ${escapeMarkdownV2(oldTp)} ➡️ *${escapeMarkdownV2(newTp)}*`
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
  const emoji = config.showEmoji ? "🚨 ⚠️ " : "";

  return [
    `${emoji}*${escapeMarkdownV2(
      isVi ? "CẢNH BÁO MỨC KÝ QUỸ (MARGIN WARNING)" : "MARGIN LEVEL WARNING"
    )}*`,
    `*Account:* \\#${escapeMarkdownV2(account.login)} \\(${escapeMarkdownV2(
      account.broker
    )}\\)`,
    `*Margin Level:* *${escapeMarkdownV2(
      account.marginLevel.toFixed(1)
    )}\\%* \\(Ngưỡng cảnh báo: ${escapeMarkdownV2(
      config.marginWarningThresholdPercent
    )}\\%\\)`,
    `*Balance:* $${escapeMarkdownV2(account.balance.toFixed(2))}`,
    `*Equity:* $${escapeMarkdownV2(account.equity.toFixed(2))}`,
    `*Free Margin:* $${escapeMarkdownV2(account.freeMargin.toFixed(2))}`,
    `*Floating P/L:* $${escapeMarkdownV2(account.floatingProfit.toFixed(2))}`,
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
  const emoji = config.showEmoji ? "📊 📋 " : "";

  let lines: string[] = [];
  lines.push(
    `${emoji}*${escapeMarkdownV2(
      isVi ? "DANH SÁCH VỊ THẾ ĐANG MỞ" : "CURRENT OPEN POSITIONS"
    )}*`
  );
  lines.push(
    `*Account:* \\#${escapeMarkdownV2(account.login)} \\| *Equity:* $${escapeMarkdownV2(
      account.equity.toFixed(2)
    )}`
  );
  lines.push(`*Total Positions:* ${escapeMarkdownV2(positions.length)}`);
  lines.push("");

  if (positions.length === 0) {
    lines.push(
      `_${escapeMarkdownV2(
        isVi ? "Không có vị thế nào đang mở." : "No open positions."
      )}_`
    );
  } else {
    positions.forEach((p, idx) => {
      const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
      const pnlStr =
        p.profit >= 0
          ? `\\+$${escapeMarkdownV2(p.profit.toFixed(2))}`
          : `\\-$${escapeMarkdownV2(Math.abs(p.profit).toFixed(2))}`;
      lines.push(
        `${idx + 1}\\. ${pEmoji} *${escapeMarkdownV2(
          p.symbol
        )}* ${escapeMarkdownV2(p.type)} ${escapeMarkdownV2(
          p.volume
        )} Lot @ ${escapeMarkdownV2(p.openPrice)} \\| PnL: *${pnlStr}* \\(ID: \\#${escapeMarkdownV2(p.ticket)}\\)`
      );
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
  const emoji = config.showEmoji ? "📊 🏦 " : "";
  const now = formatToLocalDateTime(new Date().toISOString());

  const floatSign = account.floatingProfit >= 0 ? "\\+" : "\\-";
  const floatAbs = Math.abs(account.floatingProfit).toFixed(2);
  const floatEmoji = account.floatingProfit >= 0 ? "🟩" : "🟥";

  const marginLvl = account.marginLevel ?? 0;
  const marginEmoji = marginLvl > 200 ? "🟢" : marginLvl > 100 ? "🟡" : "🔴";

  let lines: string[] = [];
  lines.push(`${emoji}*${escapeMarkdownV2(isVi ? "BÁO CÁO NHANH TÀI KHOẢN MT5" : "MT5 ACCOUNT SNAPSHOT")}*`);
  lines.push(`_${escapeMarkdownV2(now)}_`);
  lines.push("");

  // === ACCOUNT METRICS ===
  lines.push(`*${escapeMarkdownV2(isVi ? "📋 THÔNG TIN TÀI KHOẢN" : "📋 ACCOUNT INFO")}*`);
  lines.push(`• *Account:* \\#${escapeMarkdownV2(account.login)}${account.name ? ` \\(${escapeMarkdownV2(account.name)}\\)` : ""}`);
  lines.push(`• *Broker/Server:* ${escapeMarkdownV2(account.broker || "—")} \\/ ${escapeMarkdownV2(account.server || "—")}`);
  lines.push(`• *Currency:* ${escapeMarkdownV2(account.currency || "USD")} \\| *Leverage:* 1\\:${escapeMarkdownV2(account.leverage ?? 100)}`);
  lines.push("");

  lines.push(`*${escapeMarkdownV2(isVi ? "💰 SỐ DƯ & EQUITY" : "💰 BALANCE & EQUITY")}*`);
  lines.push(`• *Balance:* $${escapeMarkdownV2(account.balance.toFixed(2))}`);
  lines.push(`• *Equity:* $${escapeMarkdownV2(account.equity.toFixed(2))}`);
  lines.push(`• *Floating P/L:* ${floatEmoji} *${floatSign}$${escapeMarkdownV2(floatAbs)}*`);
  lines.push(`• *Free Margin:* $${escapeMarkdownV2(account.freeMargin.toFixed(2))}`);
  lines.push(`• *Margin Level:* ${marginEmoji} ${escapeMarkdownV2(marginLvl.toFixed(2))}\\%`);

  if (account.totalRealizedProfit !== undefined) {
    const realSign = account.totalRealizedProfit >= 0 ? "\\+" : "\\-";
    const realAbs = Math.abs(account.totalRealizedProfit).toFixed(2);
    const realEmoji = account.totalRealizedProfit >= 0 ? "🟩" : "🟥";
    lines.push(`• *Realized P/L:* ${realEmoji} *${realSign}$${escapeMarkdownV2(realAbs)}*`);
  }
  lines.push("");

  // === OPEN POSITIONS ===
  lines.push(`*${escapeMarkdownV2(isVi ? `📂 VỊ THẾ ĐANG MỞ (${positions.length})` : `📂 OPEN POSITIONS (${positions.length})`)}*`);

  if (positions.length === 0) {
    lines.push(`_${escapeMarkdownV2(isVi ? "Không có vị thế nào." : "No open positions.")}_`);
  } else {
    positions.forEach((p, idx) => {
      const pEmoji = p.type === "BUY" ? "🟢" : "🔴";
      const pnlStr =
        p.profit >= 0
          ? `\\+$${escapeMarkdownV2(p.profit.toFixed(2))}`
          : `\\-$${escapeMarkdownV2(Math.abs(p.profit).toFixed(2))}`;
      const slStr = p.sl > 0 ? escapeMarkdownV2(p.sl) : escapeMarkdownV2(isVi ? "—" : "—");
      const tpStr = p.tp > 0 ? escapeMarkdownV2(p.tp) : escapeMarkdownV2(isVi ? "—" : "—");
      lines.push(
        `${idx + 1}\\. ${pEmoji} *${escapeMarkdownV2(p.symbol)}* ${escapeMarkdownV2(p.type)} ${escapeMarkdownV2(p.volume)}L @ ${escapeMarkdownV2(p.openPrice)} \\| SL: ${slStr} TP: ${tpStr} \\| PnL: *${pnlStr}*`
      );
    });
  }

  // === RECENT HISTORY (last 5) ===
  const recentHistory = [...history].slice(-5).reverse();
  if (recentHistory.length > 0) {
    lines.push("");
    lines.push(`*${escapeMarkdownV2(isVi ? `📜 LỊCH SỬ GẦN ĐÂY (${recentHistory.length} lệnh)` : `📜 RECENT HISTORY (${recentHistory.length})`)}*`);
    recentHistory.forEach((h, idx) => {
      const hEmoji = h.type === "BUY" ? "🟢" : "🔴";
      const netP = (h.profit || 0) + (h.swap || 0) + (h.commission || 0);
      const isBreakeven = Math.abs(netP) < 0.005;
      const isWin = netP >= 0.005;
      const resultEmoji = isBreakeven ? "⚪" : isWin ? "✅" : "❌";
      const pnlStr = isBreakeven
        ? `$0\\.00`
        : isWin
        ? `\\+$${escapeMarkdownV2(netP.toFixed(2))}`
        : `\\-$${escapeMarkdownV2(Math.abs(netP).toFixed(2))}`;
      lines.push(
        `${idx + 1}\\. ${hEmoji} ${resultEmoji} *${escapeMarkdownV2(h.symbol)}* ${escapeMarkdownV2(h.type)} ${escapeMarkdownV2(h.volume)}L \\| *${pnlStr}* \\(ID: \\#${escapeMarkdownV2(h.ticket)}\\)`
      );
    });
  }

  return lines.join("\n");
}

export function formatTestMessage(config: TelegramNotificationConfig): string {
  const isVi = config.language === "vi";
  const emoji = config.showEmoji ? "🚀 🔔 " : "";

  return [
    `${emoji}*${escapeMarkdownV2(
      isVi
        ? "THÔNG BÁO THỬ NGHIỆM TỪ CHAT LAB MT5 MONITOR"
        : "TEST NOTIFICATION FROM CHAT LAB MT5 MONITOR"
    )}*`,
    `_${escapeMarkdownV2(
      isVi
        ? "Chúc mừng! Kết nối Telegram Bot của bạn đã hoạt động chính xác."
        : "Congratulations! Your Telegram Bot connection is working correctly."
    )}_`,
    `*Language:* ${escapeMarkdownV2(config.language)}`,
    `*Notify Opening:* ${escapeMarkdownV2(config.notifyTradeOpening ? "YES" : "NO")}`,
    `*Notify Closing:* ${escapeMarkdownV2(config.notifyTradeClosing ? "YES" : "NO")}`,
    `*Margin Warning Threshold:* ${escapeMarkdownV2(config.marginWarningThresholdPercent)}\\%`,
  ].join("\n");
}
