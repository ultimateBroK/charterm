/**
 * Auto-prefetches real-time multi-timeframe SMC, session, and economic
 * calendar data for slash commands and local / text-only models.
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
import { accountJournalTool } from "@/lib/tools/account-journal";
import { accountRiskTool } from "@/lib/tools/account-risk";
import { accountSizeTool } from "@/lib/tools/account-size";
import { marketAnalyzeTool } from "@/lib/tools/market-analyze";
import { marketCalendarTool } from "@/lib/tools/market-calendar";
import { marketCompareTool } from "@/lib/tools/market-compare";
import { marketNewsTool } from "@/lib/tools/market-news";
import { marketScanTool } from "@/lib/tools/market-scan";
import { marketSessionTool } from "@/lib/tools/market-session";
import { marketSmcTool } from "@/lib/tools/market-smc";
import { proprAccountTool } from "@/lib/tools/propr-account";
import { tradeMemoryTool } from "@/lib/tools/trade-memory";
import { withTimeout } from "@/lib/tools/shared";
import {
  getCachedJuliaDecision,
  triggerJuliaEvaluationBackground,
  type JevDecisionResult,
} from "@/lib/signals/jev-bridge";

const PREFETCH_TIMEOUT_MS = 20_000;

type ToolOutputWithBrief = {
  modelBrief?: string;
  [key: string]: any;
};

function formatJuliaBrief(juliaRes: JevDecisionResult): string {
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

    const input = {
      symbol,
      timeframe: "h1",
      stance,
      lastPrice,
      smc: {
        bias: isBullish ? "bullish" : "bearish",
      },
    } as const;

    // Fast-path: return cached Julia evaluation immediately if available
    const cached = getCachedJuliaDecision(input);
    if (cached && cached.available) {
      return formatJuliaBrief(cached);
    }

    // Trigger non-blocking evaluation in background so subsequent requests have warm cache
    triggerJuliaEvaluationBackground(input);

    // Do NOT block chat streaming with cold-start Python spawn
    return "";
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
  defaultSymbol?: string;
};

export async function buildChatAnalysisContext({
  userText,
  supportsTools,
  defaultSymbol,
}: ChatAnalysisContextOptions): Promise<string> {
  if (!userText || typeof userText !== "string") return "";

  // Với model hỗ trợ tool calling chuẩn (DeepSeek, OpenAI, Anthropic, v.v.):
  // KHÔNG chạy ngầm prefetch trước stream làm tăng TTFT (10-20s) và gây dual-execution.
  // Model sẽ tự quyết định gọi tool phù hợp trong quá trình stream.
  if (supportsTools) {
    return "";
  }

  const trimmed = userText.trim();
  if (isStandaloneSlashCommand(trimmed)) {
    // Standalone commands (e.g. /plan without symbol) request usage help
    return "";
  }

  const slash = matchSlashCommand(trimmed);
  const fallbackSymbol = defaultSymbol ? resolveForexSymbol(defaultSymbol) : null;
  const detectedSymbol = extractSymbolFromText(trimmed) ?? fallbackSymbol ?? "XAUUSD";

  const isPlanWithNews =
    slash?.id === "plan" && /\bnews\b|\btin\b/i.test(trimmed);
  const isPlan = slash?.id === "plan" && !isPlanWithNews;
  const isSmc = slash?.id === "smc";
  const isScan = slash?.id === "scan";
  const isCompare = slash?.id === "compare";
  const isPrice = slash?.id === "price";
  const isLot = slash?.id === "lot";
  const isCal = slash?.id === "cal";
  const isSession = slash?.id === "session";
  const isNews = slash?.id === "news";
  const isPropr = slash?.id === "propr";
  const isAccount = slash?.id === "account";

  const shouldPrefetch =
    isPlanWithNews ||
    isPlan ||
    isSmc ||
    isScan ||
    isCompare ||
    isPrice ||
    isLot ||
    isCal ||
    isSession ||
    isNews ||
    isPropr ||
    isAccount ||
    Boolean(detectedSymbol);

  if (!shouldPrefetch) return "";

  try {
    const parts: string[] = [];
    const symbol = detectedSymbol;

    if (isPlan || (!supportsTools && /kế hoạch|plan/i.test(trimmed))) {
      const fullRes = (await withTimeout(
        (marketSmcTool.execute as any)({ symbol, mode: "full" }),
        PREFETCH_TIMEOUT_MS,
        "market_smc:full",
      ).catch(() => null)) as ToolOutputWithBrief | null;

      if (fullRes?.modelBrief) {
        parts.push(`- Cấu trúc Đa Khung SMC & Chỉ Báo (H4 + H1 + M30 + M15 + M5):\n  ${fullRes.modelBrief}`);
        const juliaBrief = await queryJuliaDecisionBrief(symbol, fullRes.modelBrief, trimmed);
        if (juliaBrief) {
          parts.push(juliaBrief);
        }
      }
    } else if (isPlanWithNews) {
      const [fullRes, webRes] = await Promise.allSettled([
        withTimeout(
          (marketSmcTool.execute as any)({ symbol, mode: "full" }),
          PREFETCH_TIMEOUT_MS,
          "market_smc:full",
        ),
        withTimeout(
          (marketNewsTool.execute as any)({ symbol, partition: "all" }),
          PREFETCH_TIMEOUT_MS,
          "market_news",
        ),
      ]);

      const fullOutput = fullRes.status === "fulfilled" ? (fullRes.value as ToolOutputWithBrief) : null;
      const webOutput = webRes.status === "fulfilled" ? (webRes.value as ToolOutputWithBrief) : null;

      if (fullOutput?.modelBrief) {
        parts.push(`- Cấu trúc Đa Khung SMC & Chỉ Báo (H4 + H1 + M30 + M15 + M5):\n  ${fullOutput.modelBrief}`);
        const juliaBrief = await queryJuliaDecisionBrief(symbol, fullOutput.modelBrief, trimmed);
        if (juliaBrief) {
          parts.push(juliaBrief);
        }
      }
      if (webOutput?.modelBrief) {
        parts.push(`- Bóc Tách Tin Web & Vĩ Mô Telegram:\n  ${webOutput.modelBrief}`);
      }
    } else if (isSmc) {
      const mode = /\bscore\b|chấm điểm/i.test(trimmed) || /^\/score\b/i.test(trimmed) ? "score" : "structure";
      const res = (await withTimeout(
        (marketSmcTool.execute as any)({ symbol, mode }),
        PREFETCH_TIMEOUT_MS,
        "market_smc",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Cấu Trúc SMC/ICT:\n  ${res.modelBrief}`);
      }
    } else if (isScan) {
      const tokens = trimmed
        .split(/[\s,;]+/)
        .map((t) => resolveForexSymbol(t))
        .filter((s): s is ForexSymbol => Boolean(s));
      const syms = tokens.length > 0 ? [...new Set(tokens)] : (["XAUUSD", "EURUSD", "GBPUSD", "USDJPY"] as ForexSymbol[]);
      const res = (await withTimeout(
        (marketScanTool.execute as any)({
          targets: syms.slice(0, 6).map((s) => ({ symbol: s, timeframe: "m15" })),
        }),
        PREFETCH_TIMEOUT_MS,
        "market_scan",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Quét Thị Trường Đa Cặp:\n  ${res.modelBrief}`);
      }
    } else if (isLot) {
      const numbers = trimmed.match(/\b\d+(?:\.\d+)?\b/g)?.map(Number) ?? [];
      const entryPrice = numbers[0];
      const slPrice = numbers[1];
      if (entryPrice && slPrice) {
        const riskPctMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*%/);
        const riskPercent = riskPctMatch ? Number(riskPctMatch[1]) : 1.0;
        const res = (await withTimeout(
          (accountSizeTool.execute as any)({
            symbol,
            entryPrice,
            slPrice,
            riskPercent,
          }),
          PREFETCH_TIMEOUT_MS,
          "account_size",
        ).catch(() => null)) as ToolOutputWithBrief | null;
        if (res && "summaryVi" in res) {
          parts.push(`- Khuyến Nghị Khối Lượng (Position Sizing):\n  ${(res as any).summaryVi}`);
        }
      }
    } else if (isCal) {
      const res = (await withTimeout(
        (marketCalendarTool.execute as any)({ scope: "today" }),
        PREFETCH_TIMEOUT_MS,
        "market_calendar",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Lịch Kinh Tế Hôm Nay:\n  ${res.modelBrief}`);
      }
    } else if (isSession) {
      const res = (await withTimeout(
        (marketSessionTool.execute as any)({ symbol }),
        PREFETCH_TIMEOUT_MS,
        "market_session",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Trạng Thái Phiên & Killzone:\n  ${res.modelBrief}`);
      }
    } else if (isNews) {
      const res = (await withTimeout(
        (marketNewsTool.execute as any)({ keyword: trimmed }),
        PREFETCH_TIMEOUT_MS,
        "market_news",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Tin Tức Web & Telegram:\n  ${res.modelBrief}`);
      }
    } else if (isPrice) {
      const res = (await withTimeout(
        (marketAnalyzeTool.execute as any)({ symbol, intent: "overview" }),
        PREFETCH_TIMEOUT_MS,
        "market_analyze",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Báo Giá & Biên Độ:\n  ${res.modelBrief}`);
      }
    } else if (isCompare) {
      const tokens = trimmed
        .split(/[\s,;]+/)
        .map((t) => resolveForexSymbol(t))
        .filter((s): s is ForexSymbol => Boolean(s));
      const uniqueSyms = [...new Set(tokens)];
      if (uniqueSyms.length >= 2) {
        const res = (await withTimeout(
          (marketCompareTool.execute as any)({ symbols: uniqueSyms.slice(0, 6), mode: "both" }),
          PREFETCH_TIMEOUT_MS,
          "market_compare",
        ).catch(() => null)) as ToolOutputWithBrief | null;
        if (res?.modelBrief) {
          parts.push(`- So Sánh & Tương Quan:\n  ${res.modelBrief}`);
        }
      }
    } else if (isPropr) {
      const res = (await withTimeout(
        (proprAccountTool.execute as any)({ action: "overview" }),
        PREFETCH_TIMEOUT_MS,
        "propr_account",
      ).catch(() => null)) as { summaryVi?: string } | null;
      if (res?.summaryVi) {
        parts.push(`- Tài Khoản Quỹ Propr:\n  ${res.summaryVi}`);
      }
    } else if (isAccount) {
      if (/\bjournal\b|nhật ký/i.test(trimmed) || /^\/journal\b/i.test(trimmed)) {
        const res = (await withTimeout(
          (accountJournalTool.execute as any)({ period: "this_week", includeJournal: true }),
          PREFETCH_TIMEOUT_MS,
          "account_journal",
        ).catch(() => null)) as { summaryVi?: string } | null;
        if (res?.summaryVi) parts.push(`- Nhật Ký Giao Dịch:\n  ${res.summaryVi}`);
      } else if (/\bmem\b|ký ức/i.test(trimmed) || /^\/mem\b/i.test(trimmed)) {
        const res = (await withTimeout(
          (tradeMemoryTool.execute as any)({ action: "lookup", symbol }),
          PREFETCH_TIMEOUT_MS,
          "trade_memory",
        ).catch(() => null)) as { totalMemories?: number; winRate?: number | null } | null;
        if (res) {
          parts.push(`- Ký Ức Thực Chiến ${symbol}: ${res.totalMemories ?? 0} bài học (Winrate ${res.winRate ?? "N/A"}%)`);
        }
      } else {
        const res = (await withTimeout(
          (accountRiskTool.execute as any)({}),
          PREFETCH_TIMEOUT_MS,
          "account_risk",
        ).catch(() => null)) as { summaryVi?: string } | null;
        if (res?.summaryVi) parts.push(`- Rủi Ro Tài Khoản:\n  ${res.summaryVi}`);
      }
    } else if (!supportsTools && detectedSymbol) {
      const res = (await withTimeout(
        (marketSmcTool.execute as any)({ symbol, mode: "full" }),
        PREFETCH_TIMEOUT_MS,
        "market_smc:full",
      ).catch(() => null)) as ToolOutputWithBrief | null;
      if (res?.modelBrief) {
        parts.push(`- Cấu Trúc Đa Khung SMC & Chỉ Báo (H4 + H1 + M30 + M15 + M5):\n  ${res.modelBrief}`);
      }
    }

    if (parts.length === 0) return "";

    return (
      `\n\n[DỮ LIỆU ĐA KHUNG SMC & THỊ TRƯỜNG THỰC TẾ (HỆ THỐNG ĐÃ TRÍCH XUẤT)]\n` +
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
