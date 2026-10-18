/**
 * Auto-prefetches real-time multi-timeframe SMC, AI forecast, session, and
 * economic calendar data for slash commands and local / text-only models.
 *
 * When a model (e.g. LM Studio) does not have tool-calling enabled, this module
 * ensures it receives 100% accurate, live calculated market data around the
 * current price, completely preventing hallucination and outdated prices.
 */
import {
  isStandaloneSlashCommand,
  matchSlashCommand,
} from "@/lib/desk/slash-commands";
import { resolveForexSymbol, type ForexSymbol } from "@/lib/forex/instruments";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexForecastTool } from "@/lib/tools/forex-forecast";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { calculatePositionSizeTool } from "@/lib/tools/calculate-position-size";
import { evaluateJuliaSignal } from "@/lib/signals/jev-bridge";

const PREFETCH_TIMEOUT_MS = 20_000;

type ToolOutputWithBrief = {
  modelBrief?: string;
  [key: string]: any;
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

async function queryJuliaDecisionBrief(
  symbol: string,
  modelBrief: string,
  userText: string,
): Promise<string> {
  try {
    const isBullish = /BULLISH|TĂNG/i.test(modelBrief);
    const stance = isBullish ? "buy" : "sell";
    const priceMatch =
      modelBrief.match(/(?:Close|Giá|Last|Price)[^\d]*(\d+\.?\d*)/i) ||
      userText.match(/(\d{2,6}(?:\.\d+)?)/);
    const lastPrice = priceMatch ? Number(priceMatch[1]) : 0;
    const rsiMatch = modelBrief.match(/RSI[^\d]*(\d+\.?\d*)/i);
    const rsi = rsiMatch ? Number(rsiMatch[1]) : null;

    const juliaRes = await withTimeout(
      evaluateJuliaSignal({
        symbol,
        timeframe: "h1",
        stance,
        lastPrice,
        indicators: {
          rsi,
          emaTrend: isBullish ? "bullish" : "bearish",
        },
        smc: {
          bias: isBullish ? "bullish" : "bearish",
        },
      }),
      8000,
      "julia_decision",
    );

    if (juliaRes && juliaRes.available) {
      const decisionTag = juliaRes.decision
        ? "✅ APPROVED (Đạt điều kiện vào lệnh)"
        : "❌ REJECTED (Chưa đủ điều kiện vào lệnh)";
      const winProbPct =
        juliaRes.winProbability !== null
          ? `${(juliaRes.winProbability * 100).toFixed(1)}%`
          : "N/A";
      const quality =
        juliaRes.qualityScore !== null ? `${juliaRes.qualityScore}/100` : "N/A";
      const regimeConf =
        juliaRes.regimeConfidence !== null
          ? ` (Độ tin cậy: ${(juliaRes.regimeConfidence * 100).toFixed(0)}%)`
          : "";

      return (
        `- Thẩm Định Quyết Định Julia 1 (Local Decision Model - 144.3M - Supersonic Labs):\n` +
        `  * Trạng thái thẩm định: ${decisionTag}\n` +
        `  * Xác suất thắng (Win Probability): ${winProbPct}\n` +
        `  * Trạng thái thị trường (Regime): ${juliaRes.regime ?? "N/A"}${regimeConf}\n` +
        `  * Điểm chất lượng Setup: ${quality}\n` +
        `  * Engine: ${juliaRes.model ?? "Julia-1-144M-Local"} (Chạy trực tiếp trên máy)`
      );
    }
  } catch (err) {
    console.warn("[chat-context] Julia evaluation skipped:", err);
  }
  return "";
}

/** Extract symbol from user message text (supports Unicode / Vietnamese keywords) */
export function extractSymbolFromText(text: string): ForexSymbol | null {
  if (!text || typeof text !== "string") return null;

  const lower = text.toLowerCase();
  if (lower.includes("vàng") || lower.includes("gold")) return "XAUUSD";
  if (lower.includes("bạc") || lower.includes("silver")) return "XAGUSD";
  if (lower.includes("bitcoin") || lower.includes("btc")) return "BTCUSD";
  if (lower.includes("ethereum") || lower.includes("eth")) return "ETHUSD";
  if (lower.includes("dầu") || lower.includes("wti") || lower.includes("oil")) return "XTIUSD";
  if (lower.includes("brent")) return "XBRUSD";

  // Match words / tokens
  const tokens = text.split(/[\s/.,;:+*!?()[\]{}<>"'`~|\\]+/);
  for (const token of tokens) {
    if (!token) continue;
    const sym = resolveForexSymbol(token);
    if (sym) return sym;
  }

  return null;
}

export type ChatAnalysisContextOptions = {
  userText: string;
  supportsTools: boolean;
};

export async function buildChatAnalysisContext({
  userText,
  supportsTools,
}: ChatAnalysisContextOptions): Promise<string> {
  if (!userText || typeof userText !== "string") return "";

  const trimmed = userText.trim();
  if (isStandaloneSlashCommand(trimmed)) {
    // Standalone commands (e.g. /plan-forecast without symbol) request usage help
    return "";
  }

  const slash = matchSlashCommand(trimmed);
  const detectedSymbol = extractSymbolFromText(trimmed) ?? "XAUUSD";

  const isPlanForecast = slash?.id === "plan-forecast";
  const isPlanNews = slash?.id === "plan-news";
  const isPlan = slash?.id === "plan";
  const isForecast = slash?.id === "forecast";
  const isSmc = slash?.id === "smc";
  const isLot = slash?.id === "lot";
  const isNews = slash?.id === "news";
  const isSession = slash?.id === "session";
  const isWeb = slash?.id === "web";

  const shouldPrefetch =
    !supportsTools ||
    isPlanForecast ||
    isPlanNews ||
    isPlan ||
    isForecast ||
    isSmc ||
    isLot ||
    isNews ||
    isSession ||
    isWeb;

  if (!shouldPrefetch) return "";

  try {
    const parts: string[] = [];
    const symbol = detectedSymbol;

    if (isPlanForecast || isPlan || (!supportsTools && /kế hoạch|dự báo|forecast|plan/i.test(trimmed))) {
      const [fullRes, forecastRes] = await Promise.allSettled([
        withTimeout(
          (forexFullTool.execute as any)({ symbol }),
          PREFETCH_TIMEOUT_MS,
          "forex_full",
        ),
        withTimeout(
          (forexForecastTool.execute as any)({ symbol }),
          PREFETCH_TIMEOUT_MS,
          "forex_forecast",
        ),
      ]);

      const fullOutput = fullRes.status === "fulfilled" ? (fullRes.value as ToolOutputWithBrief) : null;
      const forecastOutput = forecastRes.status === "fulfilled" ? (forecastRes.value as ToolOutputWithBrief) : null;

      if (fullOutput?.modelBrief) {
        parts.push(`- Cấu Trúc Đa Khung Pure Price Action & Swings (H4 + H1 + M30 + M15 + M5):\n  ${fullOutput.modelBrief}`);
        const juliaBrief = await queryJuliaDecisionBrief(symbol, fullOutput.modelBrief, trimmed);
        if (juliaBrief) {
          parts.push(juliaBrief);
        }
      }
      if (forecastOutput?.modelBrief) {
        parts.push(`- Dự Báo Đa Khung AI Forecast (H4 + H1 + M30 + M15 + M5):\n  ${forecastOutput.modelBrief}`);
      }
    } else if (isPlanNews) {
      const [fullRes, webRes] = await Promise.allSettled([
        withTimeout(
          (forexFullTool.execute as any)({ symbol }),
          PREFETCH_TIMEOUT_MS,
          "forex_full",
        ),
        withTimeout(
          (forexWebAnalysisTool.execute as any)({ symbol, partition: "all" }),
          PREFETCH_TIMEOUT_MS,
          "forex_web_analysis",
        ),
      ]);

      const fullOutput = fullRes.status === "fulfilled" ? (fullRes.value as ToolOutputWithBrief) : null;
      const webOutput = webRes.status === "fulfilled" ? (webRes.value as ToolOutputWithBrief) : null;

      if (fullOutput?.modelBrief) {
        parts.push(`- Cấu Trúc Đa Khung Pure Price Action & Swings (H4 + H1 + M30 + M15 + M5):\n  ${fullOutput.modelBrief}`);
        const juliaBrief = await queryJuliaDecisionBrief(symbol, fullOutput.modelBrief, trimmed);
        if (juliaBrief) {
          parts.push(juliaBrief);
        }
      }
      if (webOutput?.modelBrief) {
        parts.push(`- Bóc Tách Tin Web & Vĩ Mô Telegram:\n  ${webOutput.modelBrief}`);
      }
    } else if (isForecast) {
      const res = (await withTimeout(
        (forexForecastTool.execute as any)({ symbol }),
        PREFETCH_TIMEOUT_MS,
        "forex_forecast",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Dự Báo Đa Khung AI Forecast:\n  ${res.modelBrief}`);
      }
    } else if (isSmc) {
      const res = (await withTimeout(
        (forexSmcTool.execute as any)({ symbol }),
        PREFETCH_TIMEOUT_MS,
        "forex_smc",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Cấu Trúc & Vùng Cản Price Action:\n  ${res.modelBrief}`);
      }
    } else if (isLot) {
      const numbers = trimmed.match(/\b\d+(?:\.\d+)?\b/g)?.map(Number) ?? [];
      const entryPrice = numbers[0];
      const slPrice = numbers[1];
      if (entryPrice && slPrice) {
        const riskPctMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*%/);
        const riskPercent = riskPctMatch ? Number(riskPctMatch[1]) : 1.0;
        const res = (await withTimeout(
          (calculatePositionSizeTool.execute as any)({
            symbol,
            entryPrice,
            slPrice,
            riskPercent,
          }),
          PREFETCH_TIMEOUT_MS,
          "calculate_position_size",
        ).catch(() => null)) as ToolOutputWithBrief | null;
        if (res && "summaryVi" in res) {
          parts.push(`- Khuyến Nghị Khối Lượng (Position Sizing):\n  ${(res as any).summaryVi}`);
        }
      }
    } else if (isNews) {
      const res = (await withTimeout(
        (economicCalendarTool.execute as any)({ scope: "today" }),
        PREFETCH_TIMEOUT_MS,
        "economic_calendar",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Lịch Kinh Tế Hôm Nay:\n  ${res.modelBrief}`);
      }
    } else if (isSession) {
      const res = (await withTimeout(
        (forexSessionTool.execute as any)({ symbol }),
        PREFETCH_TIMEOUT_MS,
        "forex_session",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Trạng Thái Phiên & Killzone:\n  ${res.modelBrief}`);
      }
    } else if (isWeb) {
      const res = (await withTimeout(
        (forexWebAnalysisTool.execute as any)({ query: trimmed }),
        PREFETCH_TIMEOUT_MS,
        "forex_web_analysis",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Tin Tức Web & Telegram:\n  ${res.modelBrief}`);
      }
    } else if (!supportsTools && detectedSymbol) {
      const res = (await withTimeout(
        (forexFullTool.execute as any)({ symbol }),
        PREFETCH_TIMEOUT_MS,
        "forex_full",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Cấu Trúc Đa Khung SMC & Chỉ Báo (H4 + H1 + M30 + M15 + M5):\n  ${res.modelBrief}`);
      }
    }

    if (parts.length === 0) return "";

    return (
      `\n\n[DỮ LIỆU ĐA KHUNG SMC, DỰ BÁO AI & THỊ TRƯỜNG THỰC TẾ (HỆ THỐNG ĐÃ TRÍCH XUẤT)]\n` +
      `Cặp giao dịch: ${symbol}\n` +
      parts.join("\n\n") +
      `\n\n🚨 QUY TẮC PHÂN TÍCH BẮT BUỘC:\n` +
      `1. Sử dụng CHÍNH XÁC các mốc giá, FVG, Order Block, Direction từ dữ liệu thực tế ở trên để phân tích và điền vào các bảng.\n` +
      `2. TUYỆT ĐỐI KHÔNG để lại các từ giữ chỗ (placeholder) như: "mốc", "[Ưu tiên hành động H1]", "[Điều kiện mở lệnh M5]", "[mốc entry]". Tất cả các ô phải có số liệu và nhận định cụ thể.\n` +
      `3. MỌI mốc giá (Entry/SL/TP/OB/FVG) BẮT BUỘC phải nằm quanh vùng Giá hiện tại trong dữ liệu thực tế. TUYỆT ĐỐI KHÔNG bịa đặt các mốc giá cũ cách xa giá hiện tại (như giá cũ 23xx từ năm 2024 khi giá hiện tại là 44xx).\n` +
      `4. TUYỆT ĐỐI KHÔNG bọc toàn bộ câu trả lời trong block code \`\`\`markdown ... \`\`\`. Xuất trực tiếp văn bản Markdown.\n` +
      `5. NẾU CÓ dữ liệu Thẩm Định Quyết Định Julia 1 ở trên: BẮT BUỘC hiển thị rõ ràng khối Callout/Blockquote [Julia 1 Decision (Local Model)] ngay sau phần Tóm tắt Kế hoạch Tổng quan để người dùng nhận biết rõ ràng:\n` +
      `   > 🤖 **Julia 1 Meta-Decision (Local 144M)**: \`[APPROVED / REJECTED]\` | **Win Probability**: XX% | **Regime**: \`[TRENDING / RANGING_CHOP / LIQUIDITY_HUNT]\` | **Setup Quality**: XX/100\n` +
      `   Kèm 1-2 câu nhận định về mức độ đồng thuận giữa kịch bản của bạn và kết quả đánh giá của mô hình Julia 1.`
    );
  } catch (err) {
    console.warn("[chat] buildChatAnalysisContext error:", err);
    return "";
  }
}
