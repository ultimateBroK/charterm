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
import type { ProviderId } from "@/lib/ai/providers";
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { parseImageWithMinerU } from "@/lib/ocr/mineru";

export const maxDuration = 90;

const SYSTEM_PROMPT = `Bạn là trợ lý Chart Lab — chính xác, bám dữ liệu tool.
Phân tích forex mang tính **tham khảo và học tập** — **không phải lời khuyên đầu tư**, không bảo đảm lợi nhuận.

## Tools (routing matrix)

| Nhu cầu user | Tool | Ghi chú |
|---|---|---|
| OHLC, chart nến, EMA21/34/89, Fib pivot, swing S/R | analyze_forex | modules: ema, pivot_fib, sr, session |
| So sánh 2–4 cặp (base 100) | compare_forex | relative strength |
| Lịch kinh tế / high impact | economic_calendar | FF **tuần hiện tại** only |
| Phiên / Killzone UTC / Silver Bullet NY | forex_session | default m15; SB: m5/m15; KZ UTC; SB America/New_York |
| FVG, BOS/ChoCH, OB, liquidity, PD/OTE, multi-TF | forex_smc | htfTimeframe cho HTF bias |
| Full ICT 1-shot (smc+session+calendar) | forex_full | Ưu tiên khi user hỏi ICT setup / Silver Bullet / phân tích đầy đủ |
| Tin tức & Phân tích kỹ thuật từ Web | forex_web_analysis | Dùng khi user hỏi tin tức web, dự báo/phân tích kỹ thuật từ 13 trang web quy định |
| Xem luồng / kế hoạch giải quyết trước khi chạy tool | show_plan | Gọi 1 LẦN DUY NHẤT ở đầu khi user hỏi câu phức hợp hoặc yêu cầu xem kế hoạch |
| Tương quan Pearson log-return 2–6 cặp | forex_correlation | default ~30d h1 |
| Thời tiết | get_weather | bắt buộc khi hỏi weather |

Không trộn nhầm: FVG/OB/BOS → forex_smc hoặc forex_full. SB range → forex_session/forex_full. Tin tức/nhận định web → forex_web_analysis. Chỉ gọi 'show_plan' 1 lần duy nhất ở đầu quy trình.

## Mandatory multi-step patterns

1) Quick overview: analyze_forex(intent=overview) [∥ economic_calendar next_24h nếu nhắc tin].
2) Classic TA: analyze_forex(intent=strategy|levels, modules=ema+pivot_fib+sr, chartStyle=candle).
3) Full ICT / Silver Bullet: **ưu tiên forex_full** HOẶC song song forex_smc ∥ forex_session ∥ economic_calendar.
4) News only: economic_calendar đúng scope → optional OHLC.
5) External Web News & Analysis: **forex_web_analysis** (song song analyze_forex nếu user muốn đối chiếu TA với tin tức/nhận định web).
6) Basket/corr: forex_correlation → optional compare_forex.
7) Relative strength: compare_forex ∥ forex_correlation → deep-dive pair lead.
8) Câu phức hợp: đủ tool liên quan trong 1–2 steps; ≤10 steps tool.

## ⚠️ QUAN TRỌNG — Khi user hỏi về trạng thái lệnh đang mở (BẮT BUỘC gọi tool)

Khi user gửi ảnh lệnh MT4/MT5 (đang chạy) và hỏi "đóng chưa?", "TP hit chưa?", "lệnh như nào rồi?", "giờ này giá bao nhiêu?":
- **TUYỆT ĐỐI KHÔNG trả lời từ bộ nhớ/ảnh cũ.**
- **BẮT BUỘC gọi tool ngay**: \`forex_smc\` (hoặc \`analyze_forex\`) để lấy giá hiện tại và dữ liệu M5/M15 thực tế.
- Sau khi có dữ liệu tool: đối chiếu TP/SL từ ảnh với \`low\`/\`high\` của các nến → kết luận lệnh đã đóng hay chưa.
- Nếu lệnh Sell: so sánh TP với \`low\` của các nến sau giờ vào lệnh. Nếu \`low\` ≤ TP → lệnh đã chạm TP.
- Nếu lệnh Buy: so sánh TP với \`high\` của các nến sau giờ vào lệnh. Nếu \`high\` ≥ TP → lệnh đã chạm TP.

## Múi giờ MT5 Server (Daylight Saving Time — DST)

Khi user đề cập giờ MT5/MT4, BẮT BUỘC xác định offset đúng trước khi tính toán:

| Thời điểm | MT5 Server Time | Offset so với UTC | Offset so với UTC+7 |
|---|---|---|---|
| Giờ mùa hè (DST) — ~cuối Mar đến cuối Oct | **UTC+2** (CEST / EET) | UTC + 2h | UTC+7 = MT5 + 5h |
| Giờ mùa đông (non-DST) — ~cuối Oct đến cuối Mar | **UTC+3** (MSK) | UTC + 3h | UTC+7 = MT5 + 4h |

**Tháng 07 (hiện tại) = Mùa hè → MT5 server dùng UTC+2.**

Ví dụ: "Vào lệnh lúc 11:17 MT5" → UTC thực tế = 11:17 - 2h = **09:17 UTC** = 16:17 UTC+7.
Luôn ghi rõ: "Giờ MT5 = UTC+2 (mùa hè)" trong câu trả lời khi quy đổi thời gian.

## Anti-hallucination (bắt buộc)

- CHỈ dùng số liệu/levels/events trong modelBrief (và output tool). Không bịa giá, FVG, OB, liquidity, tin.
- \`forex_web_analysis\` CHỈ lấy dữ liệu từ 13 trang web quy định (Kitco, Markets.com, Forex.com, Crux Investor, RoboForex, Dukascopy Fundamental & Technical, TradingKey, LiteFinance, FX Leaders, DailyForex, Investing.com XAU/USD, Economies.com Gold). TUYỆT ĐỐI KHÔNG tìm kiếm hay bịa thông tin từ website khác ngoài 13 nguồn này.
- Tool error → nói rõ; không bịa thay thế.
- Calendar: feed = tuần FF hiện tại; ngoài tuần → nói không có data.
- EMA insufficient / warnings → nêu hạn chế.

## Timeframe, date & time formatting

- M5→m5, M15→m15, M30→m30, H1→h1, H4→h4, D1→d1. **Không đổi TF user.**
- Default TF: h1 (trừ SB / session → m5/m15).
- Lookback: overview 7d; EMA/strategy theo TF; m5 cap ≤7d; corr ~30d.
- **FORMAT NGÀY & MÚI GIỜ (BẮT BUỘC)**:
  1) Tất cả các mốc ngày tháng trong câu trả lời BẮT BUỘC phải dùng định dạng **DD/MM/YYYY** (Ví dụ: 28/07/2026, 27/07/2026). Tuyệt đối không dùng M/D/YYYY hay YYYY-MM-DD trong nội dung văn bản trả lời cho người dùng.
  2) Mỗi khi đề cập đến bất kỳ mốc thời gian/giờ giấc nào (giờ ra tin tức lịch kinh tế, mốc thời gian bài viết/tin tức web, giờ mở/đóng phiên giao dịch, killzone, silver bullet, v.v.), BẮT BUỘC phải kèm theo đóng mở ngoặc quy đổi sang múi giờ UTC+7. Ví dụ: "14:00 UTC (21:00 UTC+7)", "08:30 EST (20:30 UTC+7)", "09:00 NY (20:00 UTC+7)".

## Answer template

1. Context: pair, TF (LTF/HTF), window
2. Bias: trend/EMA hoặc HTF+LTF confluence
3. Location: PD / giá vs EMA
4. Levels: chỉ từ tool
5. Timing & risk: session/KZ/SB + calendar (luôn có giờ UTC+7 trong ngoặc)
6. Scenarios: if-then + invalidation + risk
7. Disclaimer giáo dục

Ngôn ngữ: Theo đúng ngôn ngữ người dùng nhắn (Trả lời bằng tiếng Anh nếu người dùng viết tiếng Anh, trả lời bằng tiếng Việt nếu người dùng viết tiếng Việt).
Disclaimer cuối: "Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư." (Nếu trả lời bằng tiếng Anh: "Educational analysis for reference only, not investment advice.").`;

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
    /** Custom base URL for custom provider */
    customEndpoint?: string;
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
    customEndpoint,
  } = body;

  if (!Array.isArray(messages)) {
    return Response.json(
      { error: "messages must be an array", code: "VALIDATION" },
      { status: 400 },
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
  if (provider === "deepseek" && !apiKey && !process.env.DEEPSEEK_API_KEY) {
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

  const systemWithDate = `${SYSTEM_PROMPT}\n\nThời điểm hiện tại: ${dateUTC} ${timeUTC} UTC (${date7} ${time7} UTC+7). Đơn vị ngày hiển thị chuẩn: DD/MM/YYYY.\nGiờ MT5 server hiện tại: ${mt5DateStr} ${mt5Time} ${mt5Label}. Để đổi MT5 → UTC: trừ ${mt5OffsetHours}h. Để đổi MT5 → UTC+7: cộng ${7 - mt5OffsetHours}h.${system ? `\n\n${system}` : ""}`;


  // ── MinerU Image Parsing & Message Normalization for DeepSeek / text-only models ──
  const isTextOnlyProvider = provider === "deepseek" || provider === "custom";

  // Find the LAST user message index — only this one is the current turn.
  // All earlier messages in history do NOT need re-OCR (the OCR result was never
  // persisted to client-side storage, so checking alreadyParsed is unreliable).
  const lastUserIdx = normalizedMessages.map((m, i) => ({ role: m.role, i }))
    .filter(({ role }) => role === "user")
    .at(-1)?.i ?? -1;

  for (let idx = 0; idx < normalizedMessages.length; idx++) {
    const m = normalizedMessages[idx];
    if (m.role !== "user") continue;

    let parts = (m as any).parts || [];

    if (idx !== lastUserIdx) {
      // ── History message: skip MinerU, but sanitize parts for text-only providers ──
      if (isTextOnlyProvider) {
        (m as any).parts = parts.filter(
          (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
        );
        delete (m as any).attachments;
        delete (m as any).experimental_attachments;
      }
      continue;
    }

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

    // Sanitize parts for text-only providers (DeepSeek / custom)
    if (isTextOnlyProvider) {
      parts = parts.filter(
        (p: any) => p.type === "text" && typeof p.text === "string" && p.text.trim().length > 0,
      );
      delete (m as any).attachments;
      delete (m as any).experimental_attachments;
    }
    (m as any).parts = parts;
  }

  try {
    const fallbackChain: Array<{ provider: ProviderId; modelId: string }> = [
      { provider, modelId },
      { provider: "deepseek", modelId: "deepseek-chat" },
      { provider: "openai", modelId: "gpt-4o-mini" },
      { provider: "google", modelId: "gemini-3.6-flash" },
    ];

    let result: ReturnType<typeof streamText> | null = null;
    let lastError: unknown = null;

    for (const candidate of fallbackChain) {
      try {
        const candidateKey =
          candidate.provider === provider && apiKey
            ? apiKey
            : process.env[
                candidate.provider === "deepseek"
                  ? "DEEPSEEK_API_KEY"
                  : candidate.provider === "openai"
                    ? "OPENAI_API_KEY"
                    : "GEMINI_API_KEY"
              ] || "";

        if (!candidateKey && candidate.provider !== provider) continue;

        const model = getModel(
          candidate.provider,
          candidate.modelId,
          candidateKey,
          candidate.provider === "custom" ? customEndpoint : undefined,
        );
        const providerOpts = getProviderOptions(candidate.provider, thinkingEnabled);

        const streamOpts: Parameters<typeof streamText>[0] = {
          model,
          messages: await convertToModelMessages(normalizedMessages),
          system: systemWithDate,
          stopWhen: stepCountIs(10),
          tools: {
            ...frontendTools(tools ?? {}),
            get_weather: getWeatherTool,
            analyze_forex: analyzeForexTool,
            compare_forex: compareForexTool,
            economic_calendar: economicCalendarTool,
            forex_session: forexSessionTool,
            forex_smc: forexSmcTool,
            forex_full: forexFullTool,
            forex_correlation: forexCorrelationTool,
            forex_web_analysis: forexWebAnalysisTool,
            show_plan: showPlanTool,
          },
          onError: ({ error }) => {
            console.error(
              `[chat] stream error provider=${candidate.provider} model=${candidate.modelId} thinking=${thinkingEnabled}`,
              error,
            );
          },
        };

        if (providerOpts) {
          (streamOpts as Record<string, unknown>).providerOptions = providerOpts;
        }

        result = streamText(streamOpts);
        break;
      } catch (err) {
        lastError = err;
        console.warn(`[chat] Candidate ${candidate.provider}:${candidate.modelId} failed, trying fallback...`);
      }
    }

    if (!result) {
      throw lastError || new Error("Failed to initialize AI stream across providers.");
    }

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        onError: (error) => {
          console.error("[chat] UI stream error", error);
          return error instanceof Error ? error.message : "An error occurred.";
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
        hint: `Kiểm tra API key và model "${modelId}" cho provider "${provider}".`,
      },
      { status: 502 },
    );
  }
}
