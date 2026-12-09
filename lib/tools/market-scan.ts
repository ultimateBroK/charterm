import { tool, zodSchema } from "ai";
import { z } from "zod";

import { resolveForexSymbol } from "@/lib/forex/instruments";
import { deriveStructuralOrderLevels } from "@/lib/signals/trade-plan";
import { runMarketSession } from "./market-session";
import { runMarketSmc } from "./market-smc";
import { TimeframeSchema } from "./schemas";
import { getSymbolDecimals, mapWithConcurrency } from "./shared";

export const MarketScanInputSchema = z.object({
  targets: z
    .array(
      z.object({
        symbol: z.string().describe("Cặp tiền / sản phẩm (vd: EURUSD, GBPUSD, XAUUSD, USDJPY)"),
        timeframe: TimeframeSchema.optional().default("m15").describe("Khung thời gian quét"),
      }),
    )
    .min(1)
    .max(10)
    .describe("Danh sách các cặp tiền và khung thời gian cần quét đồng thời"),
  minConfluence: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .default(60)
    .describe("Ngưỡng điểm hội tụ tối thiểu (0-100) để lọc setup"),
  sessionCheck: z
    .boolean()
    .optional()
    .default(true)
    .describe("Kiểm tra phiên giao dịch & Killzone"),
});

export type MarketScanInput = z.infer<typeof MarketScanInputSchema>;

export interface ScannedSetup {
  symbol: string;
  timeframe: string;
  bias: "BULLISH" | "BEARISH" | "NEUTRAL";
  confluenceScore: number;
  keyZone: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  riskReward: string;
  activeKillzone: string | null;
  notes: string;
}

export interface DiscardedTarget {
  symbol: string;
  timeframe: string;
  confluenceScore: number;
  reason: string;
}

export interface MarketScanResult {
  kind: "batch_scan_workflow";
  scannedCount: number;
  qualifiedCount: number;
  topSetups: ScannedSetup[];
  discarded: DiscardedTarget[];
  durationMs: number;
  modelBrief: string;
}

export const marketScanTool = tool({
  description:
    "Quét đồng thời SMC & Killzone trên nhiều cặp tiền và khung thời gian trong 1 lượt gọi, tự động chấm điểm hội tụ và lọc setup đạt chuẩn.",
  inputSchema: zodSchema(MarketScanInputSchema),
  execute: async ({
    targets,
    minConfluence = 60,
    sessionCheck = true,
  }: MarketScanInput): Promise<MarketScanResult> => {
    const startWall = Date.now();

    const scanItems = await mapWithConcurrency(targets, 6, async (t) => {
      const sym = resolveForexSymbol(t.symbol) || t.symbol.toUpperCase();
      const tf = t.timeframe || "m15";
      const htf =
        tf === "m5" || tf === "m15" ? "h1" : tf === "m30" || tf === "h1" || tf === "h2" ? "h4" : undefined;

      const [smcRes, sessRes] = await Promise.all([
        runMarketSmc({ symbol: sym, timeframe: tf, htfTimeframe: htf, mode: "structure" }).catch(
          (err) => ({ error: err instanceof Error ? err.message : String(err) }),
        ),
        sessionCheck
          ? runMarketSession({ symbol: sym, timeframe: tf }).catch(() => null)
          : Promise.resolve(null),
      ]);

      return { sym, tf, smcRes, sessRes };
    });

    const topSetups: ScannedSetup[] = [];
    const discarded: DiscardedTarget[] = [];

    for (const { sym, tf, smcRes, sessRes } of scanItems) {
      if (!smcRes || "error" in smcRes) {
        discarded.push({
          symbol: sym,
          timeframe: tf,
          confluenceScore: 0,
          reason:
            smcRes && "error" in smcRes && typeof smcRes.error === "string"
              ? smcRes.error
              : "Không lấy được dữ liệu nến",
        });
        continue;
      }

      const smcRaw = smcRes as Record<string, unknown>;
      const lastPrice = typeof smcRaw.last === "number" ? smcRaw.last : 1.0;
      const decimals =
        typeof smcRaw.decimals === "number" ? smcRaw.decimals : getSymbolDecimals(sym);
      const orderBlocks = (Array.isArray(smcRaw.orderBlocks) ? smcRaw.orderBlocks : []) as Array<{
        direction: "bull" | "bear";
        top: number;
        bottom: number;
      }>;
      const fvgs = (Array.isArray(smcRaw.fvg) ? smcRaw.fvg : []) as Array<{
        direction: "bull" | "bear";
        top: number;
        bottom: number;
        mitigated: boolean;
      }>;
      const mtf = (smcRaw.mtf || {}) as {
        htfBias?: "bullish" | "bearish" | "neutral";
        ltfBias?: "bullish" | "bearish" | "neutral";
        confluence?: "aligned_bull" | "aligned_bear" | "mixed" | "neutral";
      };

      let score = 20;
      let bias: "BULLISH" | "BEARISH" | "NEUTRAL" = "NEUTRAL";

      if (mtf.ltfBias === "bullish" || mtf.htfBias === "bullish") bias = "BULLISH";
      else if (mtf.ltfBias === "bearish" || mtf.htfBias === "bearish") bias = "BEARISH";
      else if (orderBlocks.length > 0) {
        bias = orderBlocks[0]?.direction === "bull" ? "BULLISH" : "BEARISH";
      }

      if (orderBlocks.length > 0) score += 30;
      if (fvgs.some((f) => !f.mitigated)) score += 20;
      if (mtf.confluence === "aligned_bull" || mtf.confluence === "aligned_bear") score += 15;

      let activeKillzone: string | null = null;
      if (sessRes && !("error" in sessRes)) {
        const activeKzs = (sessRes as { activeKillzones?: string[] }).activeKillzones ?? [];
        if (activeKzs.length > 0) {
          activeKillzone = activeKzs[0] ?? "Active KZ";
          score += 15;
        }
      }

      const finalConfluence = Math.min(100, score);
      const { entryPrice, stopLoss, takeProfit, keyZone } = deriveStructuralOrderLevels({
        bias,
        lastPrice,
        decimals,
        symbol: sym,
        orderBlocks,
        fvgs,
      });
      const distSl = Math.abs(entryPrice - stopLoss);
      const distTp = Math.abs(takeProfit - entryPrice);
      const riskReward = distSl > 0 ? `1:${(distTp / distSl).toFixed(2)}` : "1:2.00";

      if (finalConfluence >= minConfluence && bias !== "NEUTRAL") {
        topSetups.push({
          symbol: sym,
          timeframe: tf,
          bias,
          confluenceScore: finalConfluence,
          keyZone,
          entryPrice,
          stopLoss,
          takeProfit,
          riskReward,
          activeKillzone,
          notes: `${bias} setup tại ${keyZone}, điểm hội tụ ${finalConfluence}%`,
        });
      } else {
        discarded.push({
          symbol: sym,
          timeframe: tf,
          confluenceScore: finalConfluence,
          reason:
            bias === "NEUTRAL"
              ? "Cấu trúc đi ngang / không rõ xu hướng"
              : `Điểm hội tụ ${finalConfluence}% thấp hơn ngưỡng yêu cầu ${minConfluence}%`,
        });
      }
    }

    topSetups.sort((a, b) => b.confluenceScore - a.confluenceScore);

    const durationMs = Date.now() - startWall;
    const modelBrief = `Market Scan hoàn tất trong ${durationMs}ms. Đã quét ${targets.length} mục, tìm thấy ${topSetups.length} setup đạt chuẩn (≥${minConfluence}%): ${topSetups.map((s) => `${s.symbol} (${s.bias} ${s.confluenceScore}%)`).join(", ") || "Không có setup nào thỏa mãn"}.`;

    return {
      kind: "batch_scan_workflow",
      scannedCount: targets.length,
      qualifiedCount: topSetups.length,
      topSetups,
      discarded,
      durationMs,
      modelBrief,
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No batch scan data") };
    }
    const res = output as MarketScanResult;
    const lines = [
      `### 📊 KẾT QUẢ MARKET SCAN — ${res.durationMs}ms`,
      `Đã quét: **${res.scannedCount}** cặp | Đạt chuẩn: **${res.qualifiedCount}** setup`,
      "",
    ];

    if (res.topSetups.length > 0) {
      lines.push("| Cặp Tiền | TF | Thiên Hướng | Hội Tụ | Key POI | Entry | SL | TP | R:R |");
      lines.push("|---|---|---|---|---|---|---|---|---|");
      for (const s of res.topSetups) {
        const d = getSymbolDecimals(s.symbol);
        const badge = s.bias === "BULLISH" ? "🟢 BUY" : s.bias === "BEARISH" ? "🔴 SELL" : "⚪ WAIT";
        lines.push(
          `| **${s.symbol}** | ${s.timeframe.toUpperCase()} | ${badge} | **${s.confluenceScore}%** | ${s.keyZone} | \`${s.entryPrice.toFixed(d)}\` | \`${s.stopLoss.toFixed(d)}\` | \`${s.takeProfit.toFixed(d)}\` | ${s.riskReward} |`,
        );
      }
    } else {
      lines.push("_Không có cặp tiền nào vượt qua bộ lọc hội tụ trong phiên hiện tại._");
    }

    if (res.discarded.length > 0) {
      lines.push("");
      lines.push("**Danh sách loại bỏ:**");
      for (const d of res.discarded) {
        lines.push(`- **${d.symbol}** (${d.timeframe.toUpperCase()}): ${d.reason} (${d.confluenceScore}%)`);
      }
    }

    return { type: "text", value: lines.join("\n") };
  },
});
