import { tool, zodSchema } from "ai";
import { z } from "zod";
import {
  getTradeMemories,
  saveTradeMemory,
  evaluatePendingTrades,
} from "@/lib/memory/trade-memory";
import { getPatternAnalytics } from "@/lib/memory/pattern-engine";
import { getAssetProfile } from "@/lib/memory/asset-profiles";
import { resolveForexSymbol } from "@/lib/forex/instruments";

export const TradeMemoryInputSchema = z.object({
  action: z
    .enum(["lookup", "pattern_probabilities", "asset_profile", "record_setup", "evaluate"])
    .describe(
      "Hành động: 'lookup' (tra cứu lệnh cũ & bài học), 'pattern_probabilities' (xem xác suất mẫu hình theo phiên), 'asset_profile' (xem tính cách & cạm bẫy cặp tiền), 'record_setup' (lưu setup mới), 'evaluate' (đối soát lệnh đang chạy)",
    ),
  symbol: z.string().describe("Mã cặp tiền (ví dụ: XAUUSD, EURUSD, BTCUSD)"),
  timeframe: z.string().optional().describe("Khung thời gian (m5, m15, h1, h4)"),
  direction: z.enum(["BUY", "SELL"]).optional().describe("Hướng giao dịch (nếu dùng record_setup)"),
  entryPrice: z.number().optional().describe("Giá vào lệnh (nếu dùng record_setup)"),
  stopLoss: z.number().optional().describe("Giá cắt lỗ (nếu dùng record_setup)"),
  takeProfit: z.number().optional().describe("Giá chốt lời (nếu dùng record_setup)"),
  pattern: z.string().optional().describe("Mã mẫu hình (ví dụ: NY_AM_JUDAS_SWEEP, NY_SILVER_BULLET, ASIAN_SWEEP)"),
  setupReason: z.string().optional().describe("Lý do vào lệnh"),
  session: z.string().optional().describe("Phiên giao dịch (ASIAN, LONDON, NY_AM, NY_PM)"),
});

export type TradeMemoryInput = z.infer<typeof TradeMemoryInputSchema>;

export const tradeMemoryTool = tool({
  description:
    "Tra cứu ký ức thực chiến (Trade Memory), bài học đúc kết từ lệnh cũ, xác suất mẫu hình định lượng theo phiên (Á, Âu, Mỹ), hoặc lưu trữ kế hoạch giao dịch mới.",
  inputSchema: zodSchema(TradeMemoryInputSchema),
  execute: async ({
    action,
    symbol,
    timeframe,
    direction,
    entryPrice,
    stopLoss,
    takeProfit,
    pattern,
    setupReason,
    session,
  }: TradeMemoryInput) => {
    const cleanSym = resolveForexSymbol(symbol) || symbol.toUpperCase();

    if (action === "record_setup") {
      if (!direction || entryPrice == null || stopLoss == null || takeProfit == null) {
        return {
          kind: "trade_memory_error" as const,
          error:
            "record_setup cần cung cấp direction, entryPrice, stopLoss, takeProfit — kế hoạch chưa được lưu.",
        };
      }
      const saved = saveTradeMemory({
        symbol: cleanSym,
        timeframe: timeframe || "m15",
        direction,
        entryPrice,
        stopLoss,
        takeProfit,
        pattern: pattern ?? undefined,
        setupReason: setupReason ?? undefined,
        session: session ?? undefined,
      });

      return {
        kind: "trade_memory_recorded" as const,
        symbol: cleanSym,
        record: saved,
        message: `Đã lưu kế hoạch ${direction} ${cleanSym} tại ${entryPrice} vào Ký ức thực chiến. Hệ thống sẽ tự động theo dõi và đánh giá kết quả.`,
      };
    }

    if (action === "evaluate") {
      const evalResult = await evaluatePendingTrades();
      const memories = getTradeMemories({ symbol: cleanSym, limit: 10 });
      return {
        kind: "trade_memory_evaluated" as const,
        symbol: cleanSym,
        evaluatedCount: evalResult.evaluatedCount,
        updatedTrades: evalResult.updated,
        recentMemories: memories,
      };
    }

    if (action === "pattern_probabilities") {
      const patterns = getPatternAnalytics(cleanSym, session);
      return {
        kind: "pattern_probabilities" as const,
        symbol: cleanSym,
        session: session || "ALL",
        patterns,
      };
    }

    if (action === "asset_profile") {
      const profile = getAssetProfile(cleanSym);
      return {
        kind: "asset_profile" as const,
        symbol: cleanSym,
        profile,
      };
    }

    // Default: lookup
    // Tự động trigger đối soát lệnh pending trong nền trước khi trả về
    await evaluatePendingTrades().catch(() => {});
    const memories = getTradeMemories({ symbol: cleanSym, limit: 10 });
    const patterns = getPatternAnalytics(cleanSym);
    const profile = getAssetProfile(cleanSym);

    const evaluated = memories.filter((m) => m.status === "TP_HIT" || m.status === "SL_HIT");
    const wins = evaluated.filter((m) => m.status === "TP_HIT").length;
    const losses = evaluated.filter((m) => m.status === "SL_HIT").length;
    const winRate = evaluated.length > 0 ? Number(((wins / evaluated.length) * 100).toFixed(1)) : null;

    return {
      kind: "trade_memory_overview" as const,
      symbol: cleanSym,
      totalMemories: memories.length,
      winCount: wins,
      lossCount: losses,
      winRate,
      memories,
      patterns: patterns.slice(0, 3),
      profile,
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output && typeof output.error === "string") {
      return {
        type: "text",
        value: `Lỗi bộ nhớ giao dịch: ${output.error}`,
      };
    }
    const kind = "kind" in output && typeof output.kind === "string" ? output.kind : "";
    const symbol = "symbol" in output && typeof output.symbol === "string" ? output.symbol : "";

    if (kind === "trade_memory_saved") {
      const msg = "message" in output && typeof output.message === "string" ? output.message : `Đã lưu bài học cho ${symbol}.`;
      return { type: "text", value: msg };
    }
    if (kind === "pattern_probabilities" && "patterns" in output && Array.isArray(output.patterns)) {
      const top = output.patterns
        .slice(0, 3)
        .map((p) => {
          if (p && typeof p === "object" && "pattern" in p && "winRate" in p) {
            return `${String(p.pattern)}: ${String(p.winRate)}%`;
          }
          return "";
        })
        .filter(Boolean)
        .join(", ");
      return {
        type: "text",
        value: `Xác suất mẫu hình ${symbol}: ${top || "Chưa có đủ mẫu dữ liệu"}.`,
      };
    }
    if (kind === "trade_memory_evaluated") {
      const count = "evaluatedCount" in output && typeof output.evaluatedCount === "number" ? output.evaluatedCount : 0;
      return {
        type: "text",
        value: `Đã đối soát ${count} bài học giao dịch cho ${symbol}.`,
      };
    }
    const total = "totalMemories" in output && typeof output.totalMemories === "number" ? output.totalMemories : 0;
    const wr = "winRate" in output && typeof output.winRate === "number" ? `Winrate ${output.winRate}%` : "Chưa có winrate";
    return {
      type: "text",
      value: `Bộ nhớ ${symbol}: ${total} bài học (${wr}). Chi tiết thẻ bài học hiển thị bên dưới.`,
    };
  },
});
