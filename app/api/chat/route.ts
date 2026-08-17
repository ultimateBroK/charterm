import { frontendTools } from "@assistant-ui/react-ai-sdk";
import {
  type JSONSchema7,
  streamText,
  convertToModelMessages,
  type UIMessage,
  stepCountIs,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from "ai";

import {
  getModel,
  getProviderOptions,
  DEEPSEEK_MODEL,
  getDeepSeekProviderOptions,
  getReasoningEffort,
  getChatModel,
} from "@/lib/ai/model";
import { getProvider, type ProviderId } from "@/lib/ai/providers";
import { MAX_TOOL_STEPS, SYSTEM_PROMPT, TOOLS } from "@/lib/ai/prompts";
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexForecastTool } from "@/lib/tools/forex-forecast";
import { forexInterpretTool } from "@/lib/tools/forex-interpret";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { evaluatePlanTool } from "@/lib/tools/evaluate-plan";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { calculatePositionSizeTool } from "@/lib/tools/calculate-position-size";
import { getRiskExposureTool } from "@/lib/tools/get-risk-exposure";
import { getTradeAnalyticsTool } from "@/lib/tools/get-trade-analytics";
import { exportTradeJournalTool } from "@/lib/tools/export-trade-journal";
import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";
import { parseImageWithMinerU } from "@/lib/ocr/mineru";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { evaluateShortTermTrend } from "@/lib/signals/short-term";

export const maxDuration = 90;

function isLocalhostRequest(req: Request): boolean {
  const host = req.headers.get("host") || "";
  const forwardedFor = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");

  const cleanHost = host.split(":")[0].toLowerCase();
  const isHostLocal =
    cleanHost === "localhost" ||
    cleanHost === "127.0.0.1" ||
    cleanHost === "::1" ||
    cleanHost === "[::1]";

  if (forwardedFor) {
    const clientIp = forwardedFor.split(",")[0].trim().toLowerCase();
    if (
      clientIp !== "127.0.0.1" &&
      clientIp !== "::1" &&
      clientIp !== "::ffff:127.0.0.1" &&
      clientIp !== "localhost"
    ) {
      return false;
    }
  }

  if (
    realIp &&
    realIp !== "127.0.0.1" &&
    realIp !== "::1" &&
    realIp !== "::ffff:127.0.0.1" &&
    realIp !== "localhost"
  ) {
    return false;
  }

  return isHostLocal;
}

async function buildLivePriceSnapshot(userMessageText: string): Promise<string> {
  if (!userMessageText || typeof userMessageText !== "string") return "";

  const words = userMessageText.match(/\b([A-Za-z]{3,6}|vàng|gold|bitcoin|btc|dầu|wti|brent|cable|fiber)\b/gi);
  if (!words) return "";

  let resolvedSymbol: string | null = null;
  for (const rawWord of words) {
    const sym = resolveForexSymbol(rawWord);
    if (sym) {
      resolvedSymbol = sym;
      break;
    }
  }

  if (!resolvedSymbol) return "";

  try {
    const series = await fetchForexSeries({
      symbol: resolvedSymbol as any,
      timeframe: "m15",
      lookbackDays: 1,
    });

    if ("error" in series) return "";

    const bars = analysisBarsOf(series);
    if (!bars || bars.length === 0) return "";

    const lastBar = bars[bars.length - 1]!;
    const highestHigh = Math.max(...bars.map((b) => b.high));
    const lowestLow = Math.min(...bars.map((b) => b.low));
    const decimals = resolvedSymbol.includes("JPY") || resolvedSymbol.includes("XAU") ? 2 : 5;

    const pa = analyzePriceAction(bars, decimals);
    const stTrend = evaluateShortTermTrend(bars, "m15", decimals);

    return `\n\n[REAL-TIME PRICE ACTION & SHORT-TERM TREND SNAPSHOT - ${resolvedSymbol}]\n` +
      `- Giá hiện tại (Close M15 mới nhất): ${lastBar.close.toFixed(decimals)}\n` +
      `- Biến độ nến M15 gần nhất: Open=${lastBar.open.toFixed(decimals)}, High=${lastBar.high.toFixed(decimals)}, Low=${lastBar.low.toFixed(decimals)}, Close=${lastBar.close.toFixed(decimals)}\n` +
      `- Cực trị trong chuỗi nến gần nhất: High cao nhất=${highestHigh.toFixed(decimals)}, Low thấp nhất=${lowestLow.toFixed(decimals)}\n` +
      `- Đánh giá xu hướng ngắn hạn M15: ${stTrend.summaryVi}\n` +
      `- Động lượng M15: RSI=${stTrend.momentum.rsiFast.toFixed(1)} (${stTrend.momentum.rsiSlope}), MACD=${stTrend.momentum.macdCross}, EMA Stack=${stTrend.emaAlignment}\n` +
      `- Mô hình & Cấu trúc Price Action: ${pa ? pa.summaryVi : "Chưa rõ"}\n` +
      `- HƯỚNG DẪN AI: Khi đánh giá kế hoạch giao dịch (Buy/Sell, Entry, TP, SL) cho ${resolvedSymbol}, BẮT BUỘC kết hợp Đánh giá xu hướng ngắn hạn M15 ở trên và so sánh các mốc giá với Giá hiện tại (${lastBar.close.toFixed(decimals)}). Nếu giá đã chạy qua vùng Entry hoặc chạm TP/SL trong chuỗi nến gần nhất, phải thông báo rõ kế hoạch đã đóng/qua điểm vào, KHÔNG được tư vấn chờ giá về điểm cũ nếu cấu trúc đã bị phá vỡ.`;
  } catch (err) {
    console.warn(`[chat] buildLivePriceSnapshot error for ${resolvedSymbol}:`, err);
    return "";
  }
}

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
    /** Client-selected provider */
    provider?: ProviderId;
    /** Client-selected model ID */
    modelId?: string;
    /** Client API key (sent per-request, never stored on server) */
    apiKey?: string;
  };

  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body", code: "VALIDATION" },
      { status: 400 },
    );
  }

  const {
    messages,
    system,
    tools,
    thinking,
    provider: clientProvider,
    modelId: clientModelId,
    apiKey,
  } = body;

  if (!Array.isArray(messages)) {
    return Response.json(
      { error: "messages must be an array", code: "VALIDATION" },
      { status: 400 },
    );
  }

  // ── LAN Protection & API Key Authorization ──────────────────
  const isLocal = isLocalhostRequest(req);
  const lanPinHeader = req.headers.get("x-lan-pin");
  const isPinAuthorized = Boolean(
    process.env.LAN_ACCESS_PIN &&
      lanPinHeader &&
      lanPinHeader === process.env.LAN_ACCESS_PIN,
  );
  const allowServerKeys = isLocal || isPinAuthorized;

  if (!allowServerKeys && !apiKey) {
    return Response.json(
      {
        error:
          "Truy cập từ thiết bị ngoài LAN yêu cầu nhập API key riêng trong Cài đặt (Settings) để sử dụng.",
        code: "API_KEY_REQUIRED",
      },
      { status: 401 },
    );
  }

  // Normalize messages so convertToModelMessages never fails with "reading 'map'"
  const normalizedMessages: UIMessage[] = messages.map((m: any, index: number) => {
    const id = m.id || String(index);
    const role = m.role || "user";
    let parts = m.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      const textContent =
        typeof m.content === "string"
          ? m.content
          : typeof m.text === "string"
            ? m.text
            : Array.isArray(m.content)
              ? m.content.map((c: any) => (typeof c === "string" ? c : c.text || "")).join("")
              : "";
      parts = [{ type: "text", text: textContent }];
    }
    return {
      ...m,
      id,
      role,
      content: typeof m.content === "string" ? m.content : "",
      parts,
    };
  });

  // ── Resolve provider / model ──────────────────────────────

  const provider = clientProvider ?? "deepseek";
  const modelId = clientModelId ?? "deepseek-chat";

  console.log(`[chat] incoming request -> provider="${provider}", modelId="${modelId}", thinking=${thinking !== false}`);

  // Default: thinking ON. Client can pass thinking:false.
  const envThinking = process.env.DEEPSEEK_THINKING;
  const thinkingEnabled =
    envThinking === "disabled"
      ? false
      : envThinking === "enabled"
        ? true
        : thinking !== false;

  // For legacy DeepSeek-only mode (no client provider set)
  const isLegacyDeepSeek = !clientProvider && !process.env.DEEPSEEK_API_KEY;
  if (provider === "deepseek" && !apiKey && allowServerKeys && !process.env.DEEPSEEK_API_KEY) {
    return Response.json(
      {
        error:
          "Missing API key. Set DEEPSEEK_API_KEY in .env.local or enter key in Settings.",
        code: "CONFIG",
      },
      { status: 500 },
    );
  }

  // Inject today's date in DD/MM/YYYY and current time (UTC & UTC+7)
  const now = new Date();
  const partsUTC = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const parts7 = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const dateUTC = `${partsUTC.find((p) => p.type === "day")?.value}/${partsUTC.find((p) => p.type === "month")?.value}/${partsUTC.find((p) => p.type === "year")?.value}`;
  const timeUTC = `${partsUTC.find((p) => p.type === "hour")?.value}:${partsUTC.find((p) => p.type === "minute")?.value}`;
  const date7 = `${parts7.find((p) => p.type === "day")?.value}/${parts7.find((p) => p.type === "month")?.value}/${parts7.find((p) => p.type === "year")?.value}`;
  const time7 = `${parts7.find((p) => p.type === "hour")?.value}:${parts7.find((p) => p.type === "minute")?.value}`;

  // Detect whether MT5 server is currently in DST (summer = UTC+2) or non-DST (winter = UTC+3).
  // Most brokers follow EET/EEST (Eastern European Time):
  //   DST active: last Sun of March → last Sun of October  → UTC+2 (CEST/EET)
  //   DST inactive: last Sun of October → last Sun of March → UTC+3 (MSK / EET winter)
  const lastSundayOf = (year: number, month: number): Date => {
    const d = new Date(Date.UTC(year, month, 1)); // 1st day of next month
    d.setUTCDate(0); // last day of target month
    d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // back to last Sunday
    return d;
  };
  const utcYear = now.getUTCFullYear();
  const dstStart = lastSundayOf(utcYear, 2); // last Sun March (month index 2 → 0-based)
  const dstEnd   = lastSundayOf(utcYear, 9); // last Sun October
  const isMt5Summer = now >= dstStart && now < dstEnd;
  const mt5OffsetHours = isMt5Summer ? 2 : 3;
  const mt5Label = isMt5Summer ? "UTC+2 (Mùa hè / DST)" : "UTC+3 (Mùa đông / non-DST)";
  const mt5Time = new Intl.DateTimeFormat("en-GB", {
    timeZone: isMt5Summer ? "Europe/Helsinki" : "Europe/Moscow",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const mt5DateStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: isMt5Summer ? "Europe/Helsinki" : "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(now).split("/").join("/");

  const marketStatus = getMarketStatusInfo(now);

  const lastUserMsg = normalizedMessages.filter((m) => m.role === "user").at(-1);
  let lastUserText = "";
  if (lastUserMsg) {
    const parts = (lastUserMsg as any).parts;
    if (Array.isArray(parts)) {
      lastUserText = parts
        .filter((p: any) => p.type === "text" && typeof p.text === "string")
        .map((p: any) => p.text)
        .join("\n");
    } else if (typeof (lastUserMsg as any).content === "string") {
      lastUserText = (lastUserMsg as any).content;
    }
  }

  const priceSnapshotText = await buildLivePriceSnapshot(lastUserText);

  const systemWithDate = `${SYSTEM_PROMPT}\n\nThời điểm hiện tại: ${dateUTC} ${timeUTC} UTC (${date7} ${time7} UTC+7) [${marketStatus.dayOfWeekVN}]. Đơn vị ngày hiển thị chuẩn: DD/MM/YYYY.\nGiờ MT5 server hiện tại: ${mt5DateStr} ${mt5Time} ${mt5Label}. Để đổi MT5 → UTC: trừ ${mt5OffsetHours}h. Để đổi MT5 → UTC+7: cộng ${7 - mt5OffsetHours}h.\n\n${marketStatus.summaryPromptText}${priceSnapshotText}${system ? `\n\n${system}` : ""}`;



  // ── MinerU Image Parsing & Message Normalization for DeepSeek / LM Studio / text-only models ──
  const isTextOnlyProvider = provider === "deepseek" || provider === "qwen" || provider === "lmstudio";

  // Find the LAST user message index — only this one is the current turn.
  // All earlier messages in history do NOT need re-OCR (the OCR result was never
  // persisted to client-side storage, so checking alreadyParsed is unreliable).
  const lastUserIdx = normalizedMessages.map((m, i) => ({ role: m.role, i }))
    .filter(({ role }) => role === "user")
    .at(-1)?.i ?? -1;

  const cleanedMessages: UIMessage[] = [];

  for (let idx = 0; idx < normalizedMessages.length; idx++) {
    const m = normalizedMessages[idx];

    if (isTextOnlyProvider) {
      if (m.role === "user") {
        let parts = (m as any).parts || [];

        if (idx === lastUserIdx) {
          // ── Current (last) user message: extract images and run MinerU OCR ──
          const imagesToParse: string[] = [];

          const isImageData = (str: any) => {
            if (typeof str !== "string") return false;
            if (str.startsWith("data:image/")) return true;
            if (/\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(str)) return true;
            return false;
          };

          const walkForImages = (obj: any) => {
            if (!obj) return;
            if (typeof obj === "string") {
              if (isImageData(obj)) imagesToParse.push(obj);
              return;
            }
            if (Array.isArray(obj)) {
              obj.forEach(walkForImages);
              return;
            }
            if (typeof obj === "object") {
              if (obj.type === "image" && obj.image) walkForImages(obj.image);
              else if (obj.type === "file" && (obj.mimeType?.startsWith("image/") || obj.mediaType?.startsWith("image/"))) {
                walkForImages(obj.data || obj.url);
              } else if (obj.contentType?.startsWith("image/")) {
                walkForImages(obj.url || obj.content);
              } else {
                if (obj.content) walkForImages(obj.content);
                if (obj.parts) walkForImages(obj.parts);
                if (obj.attachments) walkForImages(obj.attachments);
                if (obj.experimental_attachments) walkForImages(obj.experimental_attachments);
              }
            }
          };

          walkForImages(m);

          const uniqueImages = Array.from(new Set(imagesToParse));
          if (uniqueImages.length > 0) {
            console.log(`[chat] Found ${uniqueImages.length} image(s) in current message, processing with MinerU...`);
            for (const imgData of uniqueImages) {
              const mineruRes = await parseImageWithMinerU(imgData);
              if (mineruRes.success && mineruRes.markdown) {
                console.log(`[chat] MinerU extracted ${mineruRes.markdown.length} chars of Markdown content`);
                parts.push({
                  type: "text",
                  text: `\n\n[Thông tin bảng biểu & nội dung trích xuất từ ảnh đính kèm bằng MinerU OCR]:\n${mineruRes.markdown}\n`,
                });
              } else {
                console.warn(`[chat] MinerU extraction failed or empty:`, mineruRes.error || "No content");
              }
            }
          }
        }

        // Keep text parts only for text-only / local models
        parts = parts.filter(
          (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
        );
        const textContent = parts.map((p: any) => p.text).join("\n").trim() || (typeof (m as any).content === "string" ? (m as any).content : "");
        if (textContent.trim()) {
          cleanedMessages.push({
            id: m.id,
            role: "user",
            parts: [{ type: "text", text: textContent }],
          } as UIMessage);
        }
      } else if (m.role === "assistant") {
        let textContent = typeof (m as any).content === "string" ? (m as any).content : "";
        if (Array.isArray((m as any).parts)) {
          const textParts = (m as any).parts
            .filter((p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0)
            .map((p: any) => p.text)
            .join("\n");
          if (textParts) textContent = textParts;
        }
        if (textContent.trim()) {
          cleanedMessages.push({
            id: m.id,
            role: "assistant",
            parts: [{ type: "text", text: textContent }],
          } as UIMessage);
        }
      }
      // Note: Skip raw tool-response / system messages in history to prevent schema errors in LM Studio
    } else {
      cleanedMessages.push(m);
    }
  }

  try {
    const providerDef = getProvider(provider);
    const envVarName = providerDef?.envKey;
    let serverKey = "";
    if (allowServerKeys && envVarName) {
      serverKey = process.env[envVarName] || "";
      if (!serverKey && provider === "qwen") {
        serverKey = process.env.ALIYUN_API_KEY || "";
      }
    }
    // LM Studio runs locally and typically does not require an API key
    if (provider === "lmstudio" && !apiKey && !serverKey) {
      serverKey = "lm-studio";
    }
    const effectiveKey = apiKey || serverKey;

    if (!effectiveKey) {
      const providerLabel = providerDef?.label || providerDef?.name || provider;
      const envHint = envVarName ? ` hoặc cấu hình ${envVarName} trong file .env.local` : "";
      return Response.json(
        {
          error: `Thiếu API Key cho provider "${providerLabel}". Vui lòng mở Cài đặt (Settings ⚙️) để nhập API Key${envHint}.`,
          code: "API_KEY_REQUIRED",
          hint: `Mở Cài đặt ⚙️ -> chọn provider "${providerLabel}" -> nhập API Key.`,
        },
        { status: 400 },
      );
    }

    const model = getModel(
      provider,
      modelId,
      effectiveKey,
    );
    const providerOpts = getProviderOptions(provider, thinkingEnabled);

    // LM Studio local models generally do not support OpenAI tool calling schemas (causing "Invalid type for input")
    const supportsTools = provider !== "lmstudio";

    const streamOpts: Parameters<typeof streamText>[0] = {
      model,
      messages: await convertToModelMessages(cleanedMessages.length > 0 ? cleanedMessages : normalizedMessages),
      system: systemWithDate,
      stopWhen: stepCountIs(MAX_TOOL_STEPS),
      ...(supportsTools
        ? {
            tools: {
              ...frontendTools(tools ?? {}),
              [TOOLS.getWeather]: getWeatherTool,
              [TOOLS.analyzeForex]: analyzeForexTool,
              [TOOLS.compareForex]: compareForexTool,
              [TOOLS.economicCalendar]: economicCalendarTool,
              [TOOLS.forexSession]: forexSessionTool,
              [TOOLS.forexSmc]: forexSmcTool,
              [TOOLS.forexFull]: forexFullTool,
              [TOOLS.forexCorrelation]: forexCorrelationTool,
              [TOOLS.forexForecast]: forexForecastTool,
              [TOOLS.forexInterpret]: forexInterpretTool,
              [TOOLS.forexWebAnalysis]: forexWebAnalysisTool,
              [TOOLS.showPlan]: showPlanTool,
              [TOOLS.evaluatePlan]: evaluatePlanTool,
              [TOOLS.calculatePositionSize]: calculatePositionSizeTool,
              [TOOLS.getRiskExposure]: getRiskExposureTool,
              [TOOLS.getTradeAnalytics]: getTradeAnalyticsTool,
              [TOOLS.exportTradeJournal]: exportTradeJournalTool,
            },
          }
        : {}),
      onError: ({ error }) => {
        console.error(
          `[chat] stream error provider=${provider} model=${modelId} thinking=${thinkingEnabled}`,
          error,
        );
      },
    };

    if (providerOpts) {
      (streamOpts as Record<string, unknown>).providerOptions = providerOpts;
    }

    const result = streamText(streamOpts);

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        onError: (error) => {
          console.error("[chat] UI stream error", error);
          let rawMsg = "";
          if (error instanceof Error) {
            rawMsg = error.message;
          } else if (typeof error === "string") {
            rawMsg = error;
          } else if (typeof error === "object" && error !== null) {
            const errObj = error as Record<string, any>;
            rawMsg =
              errObj.message ||
              errObj.error?.message ||
              (typeof errObj.error === "string" ? errObj.error : "") ||
              JSON.stringify(error);
          } else {
            rawMsg = String(error);
          }

          if (
            rawMsg.includes("Unauthorized") ||
            rawMsg.includes("401") ||
            rawMsg.includes("invalid_api_key") ||
            rawMsg.includes("Authentication")
          ) {
            const providerLabel = providerDef?.label || providerDef?.name || provider;
            return `[Lỗi Xác Thực 401] API Key không hợp lệ hoặc đã hết hạn cho provider "${providerLabel}". Vui lòng kiểm tra lại API Key trong Cài đặt (Settings ⚙️) hoặc file .env.local.`;
          }

          if (
            rawMsg.toLowerCase().includes("context size") ||
            rawMsg.toLowerCase().includes("context length") ||
            rawMsg.toLowerCase().includes("exceeds the available context") ||
            rawMsg.toLowerCase().includes("too many tokens")
          ) {
            return `[Lỗi Context Size trong LM Studio] Request vượt quá Context Size hiện tại của mô hình (${rawMsg}).\n👉 Cách khắc phục: Trong LM Studio -> Model Settings -> Tăng Context Length (n_ctx) lên 16384 hoặc 32768 tokens rồi Reload lại model.`;
          }

          if (
            rawMsg.includes("Invalid type for 'input'") ||
            rawMsg.includes("invalid_union")
          ) {
            return `[Lỗi Định Dạng LM Studio] LM Studio từ chối định dạng input (${rawMsg}).\n👉 Nguyên nhân & Cách khắc phục:\n1. Model đang nạp trong LM Studio có thể là model Embedding hoặc không hỗ trợ định dạng Chat.\n2. Vui lòng đảm bảo bạn đang nạp một mô hình Chat LLM (ví dụ: Qwen2.5-Instruct, Llama-3.1-Instruct, DeepSeek-R1-Distill) trong LM Studio.\n3. Hãy thử tạo một đoạn chat mới (New Chat ➕) để làm mới ngữ cảnh gửi sang LM Studio.`;
          }

          return rawMsg || "An error occurred.";
        },
      }),
    });
  } catch (error) {
    console.error("[chat] request failed", error);
    const message =
      error instanceof Error ? error.message : "Unexpected chat error";
    return Response.json(
      {
        error: message,
        code: "UPSTREAM",
        hint: `Kiểm tra lại API key, Endpoint URL và Model ID "${modelId}" cho provider "${provider}".`,
      },
      { status: 502 },
    );
  }
}
