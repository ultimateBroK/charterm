import { Bot, InputFile } from "grammy";

declare global {
  var __telegram_fetch: typeof fetch | undefined;
}

function createBot(token: string): Bot {
  return new Bot(
    token,
    globalThis.__telegram_fetch
      ? { client: { fetch: globalThis.__telegram_fetch } }
      : undefined
  );
}

// Re-export all client-safe formatting utilities for backward compatibility on server routes
export * from "./formatters";

/**
 * Sends a raw message to Telegram using grammY Bot SDK.
 * Uses HTML parse_mode to support animated <tg-emoji> tags.
 */
export type SendTelegramOptions = {
  replyToMessageId?: number;
  messageThreadId?: number;
};

export type SendTelegramAllOptions = {
  replyToMessageMap?: Map<string, number> | Record<string, number>;
};

/**
 * Sends a raw message to Telegram using grammY Bot SDK.
 * Uses HTML parse_mode to support animated <tg-emoji> tags.
 * Supports replying to a previous message via options.replyToMessageId.
 */
function isTelegramEntityParseError(err: any): boolean {
  const msg = String(err?.description || err?.message || "").toLowerCase();
  return msg.includes("can't parse entities") || msg.includes("failed to parse entities") || msg.includes("entity");
}

/**
 * Sends a raw message to Telegram using grammY Bot SDK.
 * Uses HTML parse_mode to support animated <tg-emoji> tags.
 * Supports replying to a previous message via options.replyToMessageId.
 */
export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  options?: SendTelegramOptions
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  if (!botToken || !chatId) {
    return { success: false, error: "Bot token or Chat ID missing" };
  }

  const replyParams = options?.replyToMessageId
    ? { message_id: options.replyToMessageId, allow_sending_without_reply: true }
    : undefined;

  try {
    const bot = createBot(botToken);
    const res = await bot.api.sendMessage(chatId, text, {
      parse_mode: "HTML",
      reply_parameters: replyParams,
      message_thread_id: options?.messageThreadId,
    });
    return { success: true, messageId: res.message_id };
  } catch (err: any) {
    // Fallback attempt ONLY if Telegram failed specifically due to HTML entity formatting
    if (isTelegramEntityParseError(err)) {
      try {
        const bot = createBot(botToken);
        const plainText = text.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
        const res = await bot.api.sendMessage(chatId, plainText, {
          reply_parameters: replyParams,
          message_thread_id: options?.messageThreadId,
        });
        return { success: true, messageId: res.message_id };
      } catch (fallbackErr: any) {
        return {
          success: false,
          error: fallbackErr?.message || err?.message || "Telegram API call failed",
        };
      }
    }
    return {
      success: false,
      error: err?.message || "Telegram API call failed",
    };
  }
}

/**
 * Broadcasts a message to multiple Telegram chat IDs / channel IDs.
 * Enforces rate limiting between chat ID sends to prevent Telegram HTTP 429.
 * Optionally threads/replies to specific previous messages via options.replyToMessageMap.
 */
export async function sendTelegramMessageToAll(
  botToken: string,
  chatIds: string[],
  text: string,
  options?: SendTelegramAllOptions
): Promise<{
  success: boolean;
  messageIdMap: Map<string, number>;
  errors?: string[];
}> {
  const sanitizedChatIds = Array.from(
    new Set(chatIds?.map((c) => String(c).trim()).filter((c) => c.length > 0) || [])
  );

  if (!botToken || sanitizedChatIds.length === 0) {
    return {
      success: false,
      messageIdMap: new Map(),
      errors: ["Bot token or Chat IDs missing"],
    };
  }

  const messageIdMap = new Map<string, number>();
  const errors: string[] = [];
  let atLeastOneSuccess = false;

  for (let i = 0; i < sanitizedChatIds.length; i++) {
    const chatId = sanitizedChatIds[i];
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 1100));
    }
    const replyMsgId = options?.replyToMessageMap instanceof Map
      ? options.replyToMessageMap.get(chatId)
      : options?.replyToMessageMap?.[chatId];

    const res = await sendTelegramMessage(botToken, chatId, text, {
      replyToMessageId: replyMsgId,
    });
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
 * Sends a photo (PNG buffer) with an HTML caption to a Telegram chat.
 * Used for position charts showing ENTRY / TP / SL levels.
 * Supports replying to a previous message via options.replyToMessageId.
 */
export async function sendTelegramPhoto(
  botToken: string,
  chatId: string,
  photo: Buffer | Uint8Array,
  caption?: string,
  options?: SendTelegramOptions
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  if (!botToken || !chatId) {
    return { success: false, error: "Bot token or Chat ID missing" };
  }

  // Telegram photo caption maximum limit is 1024 characters.
  // Truncate cleanly if needed to keep as exactly ONE message; NEVER dispatch duplicate follow-up text.
  let photoCaption: string | undefined = caption;
  if (photoCaption && photoCaption.length > 1024) {
    photoCaption = photoCaption.slice(0, 1020) + "...";
  }

  const replyParams = options?.replyToMessageId
    ? { message_id: options.replyToMessageId, allow_sending_without_reply: true }
    : undefined;

  try {
    const bot = createBot(botToken);
    const res = await bot.api.sendPhoto(chatId, new InputFile(photo, "chart.png"), {
      caption: photoCaption,
      parse_mode: "HTML",
      reply_parameters: replyParams,
      message_thread_id: options?.messageThreadId,
    });

    return { success: true, messageId: res.message_id };
  } catch (err: any) {
    // Fallback: ONLY retry without HTML parse_mode if failure was specifically an HTML entity parse error
    if (isTelegramEntityParseError(err)) {
      try {
        const bot = createBot(botToken);
        const plainCaption = photoCaption
          ? photoCaption
              .replace(/<[^>]*>/g, "")
              .replace(/&amp;/g, "&")
              .replace(/&lt;/g, "<")
              .replace(/&gt;/g, ">")
              .replace(/&quot;/g, '"')
          : undefined;
        const res = await bot.api.sendPhoto(chatId, new InputFile(photo, "chart.png"), {
          caption: plainCaption ? plainCaption.slice(0, 1024) : undefined,
          reply_parameters: replyParams,
          message_thread_id: options?.messageThreadId,
        });

        return { success: true, messageId: res.message_id };
      } catch (fallbackErr: any) {
        return {
          success: false,
          error: fallbackErr?.message || err?.message || "Telegram sendPhoto failed",
        };
      }
    }

    return {
      success: false,
      error: err?.message || "Telegram sendPhoto failed",
    };
  }
}

/**
 * Broadcasts a photo to multiple Telegram chat IDs with rate limiting
 * (1100ms between channels, matching sendTelegramMessageToAll).
 * Optionally threads/replies to specific previous messages via options.replyToMessageMap.
 */
export async function sendTelegramPhotoToAll(
  botToken: string,
  chatIds: string[],
  photo: Buffer | Uint8Array,
  caption?: string,
  options?: SendTelegramAllOptions
): Promise<{
  success: boolean;
  messageIdMap: Map<string, number>;
  errors?: string[];
}> {
  const sanitizedChatIds = Array.from(
    new Set(chatIds?.map((c) => String(c).trim()).filter((c) => c.length > 0) || [])
  );

  if (!botToken || sanitizedChatIds.length === 0) {
    return {
      success: false,
      messageIdMap: new Map(),
      errors: ["Bot token or Chat IDs missing"],
    };
  }

  const messageIdMap = new Map<string, number>();
  const errors: string[] = [];
  let atLeastOneSuccess = false;

  for (let i = 0; i < sanitizedChatIds.length; i++) {
    const chatId = sanitizedChatIds[i];
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 1100));
    }
    const replyMsgId = options?.replyToMessageMap instanceof Map
      ? options.replyToMessageMap.get(chatId)
      : options?.replyToMessageMap?.[chatId];

    const res = await sendTelegramPhoto(botToken, chatId, photo, caption, {
      replyToMessageId: replyMsgId,
    });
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
    const bot = createBot(botToken);
    try {
      await bot.api.editMessageText(chatId, messageId, text, { parse_mode: "HTML" });
      return { success: true };
    } catch (err: any) {
      const errMsg = String(err?.message || err);
      if (errMsg.includes("message is not modified")) {
        return { success: true };
      }
      if (
        errMsg.includes("there is no text in the message to edit") ||
        errMsg.includes("no text")
      ) {
        await bot.api.editMessageCaption(chatId, messageId, {
          caption: text,
          parse_mode: "HTML",
        });
        return { success: true };
      }
      throw err;
    }
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    if (
      errMsg.includes("message is not modified") ||
      errMsg.includes("caption is not modified")
    ) {
      return { success: true };
    }

    // Only fallback if HTML parsing failed — strip tags and retry
    try {
      const bot = createBot(botToken);
      const plainText = text
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"');
      try {
        await bot.api.editMessageText(chatId, messageId, plainText);
      } catch (e: any) {
        await bot.api.editMessageCaption(chatId, messageId, { caption: plainText });
      }
      return { success: true };
    } catch (fallbackErr: any) {
      return {
        success: false,
        error:
          err?.message ||
          fallbackErr?.message ||
          "Telegram API edit message failed",
      };
    }
  }
}

/**
 * Edits an existing Telegram photo message in place, replacing both the photo image
 * and its caption (HTML format). Uses editMessageMedia API.
 */
export async function editTelegramPhotoMedia(
  botToken: string,
  chatId: string,
  messageId: number,
  photo: Buffer | Uint8Array,
  caption?: string
): Promise<{ success: boolean; error?: string }> {
  if (!botToken || !chatId || !messageId) {
    return { success: false, error: "Missing parameters for photo edit" };
  }

  try {
    const bot = createBot(botToken);
    await bot.api.editMessageMedia(
      chatId,
      messageId,
      {
        type: "photo",
        media: new InputFile(photo, "chart.png"),
        caption,
        parse_mode: "HTML",
      }
    );
    return { success: true };
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    if (
      errMsg.includes("message is not modified") ||
      errMsg.includes("media is not modified")
    ) {
      return { success: true };
    }

    // Fallback: retry without HTML parsing if caption formatting failed
    try {
      const bot = createBot(botToken);
      const plainCaption = caption
        ? caption
            .replace(/<[^>]*>/g, "")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
        : undefined;
      await bot.api.editMessageMedia(chatId, messageId, {
        type: "photo",
        media: new InputFile(photo, "chart.png"),
        caption: plainCaption,
      });
      return { success: true };
    } catch (fallbackErr: any) {
      // If editMessageMedia fails (e.g. original message was text-only), fallback to text edit
      const textRes = await editTelegramMessage(botToken, chatId, messageId, caption || "");
      if (textRes.success) return { success: true };

      return {
        success: false,
        error: err?.message || fallbackErr?.message || "Telegram editMessageMedia failed",
      };
    }
  }
}
