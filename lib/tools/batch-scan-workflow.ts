import { tool, zodSchema } from "ai";
import { z } from "zod";
import { PtcRunner, type PtcStepDescriptor } from "@/lib/ai/workflow/ptc-runner";
import { runForexSmc } from "@/lib/tools/forex-smc";
import { runForexSession } from "@/lib/tools/forex-session";
import { type Timeframe } from "@/lib/tools/schemas";
import { deriveStructuralOrderLevels } from "@/lib/signals/trade-plan";
import { resolveForexSymbol } from "@/lib/forex/instruments";

export const BatchScanInputSchema = z.object({
  targets: z
    .array(
      z.object({
        symbol: z.string().describe("Cặp tiền / sản phẩm (vd: EURUSD, GBPUSD, XAUUSD, USDJPY)"),
        timeframe: z
          .enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"])
          .optional()
          .default("m15")
          .describe("Khung thời gian quét"),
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
    .describe("Có kiểm tra điều kiện phiên giao dịch và Killzone hay không"),
});

export type BatchScanInput = z.infer<typeof BatchScanInputSchema>;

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

export interface BatchScanResult {
  kind: "batch_scan_workflow";
  scannedCount: number;
  qualifiedCount: number;
  topSetups: ScannedSetup[];
  discarded: DiscardedTarget[];
  durationMs: number;
  modelBrief: string;
}

/**
 * Programmatic Tool Calling (PTC) Engine for Batch Market Scans.
 * Evaluates multiple symbols and timeframes concurrently in a single turn.
 */
export const batchScanWorkflowTool = tool({
  description:
    "Công cụ PTC Quét Thị Trường Hàng Loạt (Batch Scan Workflow) — Chạy đồng thời SMC & Phiên giao dịch trên nhiều cặp tiền (EURUSD, GBPUSD, XAUUSD...) và nhiều khung thời gian trong 1 lượt gọi duy nhất, tự động tính điểm hội tụ và lọc ra các setup đạt chuẩn.",
  inputSchema: zodSchema(BatchScanInputSchema),
  execute: async ({ targets, minConfluence = 60, sessionCheck = true }: BatchScanInput): Promise<BatchScanResult> => {
    const startWall = Date.now();

    const ptc = new PtcRunner({
      forex_smc: async (input) => {
        const { symbol, timeframe } = input as { symbol: string; timeframe?: Timeframe };
        return runForexSmc({ symbol, timeframe });
      },
      forex_session: async (input) => {
        const { symbol, timeframe } = input as { symbol: string; timeframe?: Timeframe };
        return runForexSession({ symbol, timeframe });
      },
    });

    const steps: PtcStepDescriptor[] = [];

    for (const t of targets) {
      const resolved = resolveForexSymbol(t.symbol);
      const sym = resolved || t.symbol.toUpperCase();
      const tf = t.timeframe || "m15";

      steps.push({
        id: `smc_${sym}_${tf}`,
        tool: "forex_smc",
        input: { symbol: sym, timeframe: tf },
      });

      if (sessionCheck) {
        steps.push({
          id: `session_${sym}_${tf}`,
          tool: "forex_session",
          input: { symbol: sym, timeframe: tf },
        });
      }
    }

    const ptcResult = await ptc.executeWorkflow({
      name: "BatchMarketScanWorkflow",
      concurrency: 8,
      steps,
    });

    const topSetups: ScannedSetup[] = [];
    const discarded: DiscardedTarget[] = [];

    for (const t of targets) {
      const resolved = resolveForexSymbol(t.symbol);
      const sym = resolved || t.symbol.toUpperCase();
      const tf = t.timeframe || "m15";

      const smcRaw = ptcResult.outputs.get(`smc_${sym}_${tf}`) as Record<string, unknown> | undefined;
      const sessionRaw = ptcResult.outputs.get(`session_${sym}_${tf}`) as Record<string, unknown> | undefined;

      if (!smcRaw || "error" in smcRaw) {
        discarded.push({
          symbol: sym,
          timeframe: tf,
          confluenceScore: 0,
          reason: typeof smcRaw?.error === "string" ? smcRaw.error : "Không lấy được dữ liệu nến",
        });
        continue;
      }

      const lastPrice = typeof smcRaw.last === "number" ? smcRaw.last : 1.0;
      const decimals = typeof smcRaw.decimals === "number" ? smcRaw.decimals : 5;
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
      const mtf = (smcRaw.mtf || {}) as Record<string, unknown>;

      let score = 20; // Base score for valid data
      let bias: "BULLISH" | "BEARISH" | "NEUTRAL" = "NEUTRAL";

      if (mtf.ltfBias === "bull" || mtf.htfBias === "bull") bias = "BULLISH";
      else if (mtf.ltfBias === "bear" || mtf.htfBias === "bear") bias = "BEARISH";
      else if (orderBlocks.length > 0) {
        bias = orderBlocks[0]?.direction === "bull" ? "BULLISH" : "BEARISH";
      }

      // Confluence checks
      if (orderBlocks.length > 0) score += 30;
      if (fvgs.some((f) => !f.mitigated)) score += 20;
      if (mtf.confluence === true) score += 15;

      // Session checks
      let activeKillzone: string | null = null;
      if (sessionRaw) {
        const kzList = (Array.isArray(sessionRaw.killzones) ? sessionRaw.killzones : []) as Array<{
          label?: string;
          active?: boolean;
        }>;
        const activeKz = kzList.find((k) => k.active);
        if (activeKz) {
          activeKillzone = activeKz.label || "Active KZ";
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

    // Sort top setups by confluence score descending
    topSetups.sort((a, b) => b.confluenceScore - a.confluenceScore);

    const durationMs = Date.now() - startWall;
    const modelBrief = `PTC Batch Scan hoàn tất trong ${durationMs}ms. Đã quét ${targets.length} mục, tìm thấy ${topSetups.length} setup đạt chuẩn (≥${minConfluence}%): ${topSetups.map((s) => `${s.symbol} (${s.bias} ${s.confluenceScore}%)`).join(", ") || "Không có setup nào thỏa mãn"}.`;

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
    const res = output as BatchScanResult;
    const lines = [
      `### 📊 KẾT QUẢ BATCH SCAN WORKFLOW (PTC) — ${res.durationMs}ms`,
      `Đã quét: **${res.scannedCount}** cặp | Đạt chuẩn: **${res.qualifiedCount}** setup (≥ ngưỡng hội tụ)`,
      "",
    ];

    if (res.topSetups.length > 0) {
      lines.push("| Cặp Tiền | TF | Thiên Hướng | Hội Tụ | Vùng Key POI | Entry | SL | TP | R:R |");
      lines.push("|---|---|---|---|---|---|---|---|---|");
      for (const s of res.topSetups) {
        const badge = s.bias === "BULLISH" ? "🟢 BUY" : s.bias === "BEARISH" ? "🔴 SELL" : "⚪ WAIT";
        lines.push(
          `| **${s.symbol}** | ${s.timeframe.toUpperCase()} | ${badge} | **${s.confluenceScore}%** | ${s.keyZone} | \`${s.entryPrice.toFixed(5)}\` | \`${s.stopLoss.toFixed(5)}\` | \`${s.takeProfit.toFixed(5)}\` | ${s.riskReward} |`,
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

    return {
      type: "text",
      value: lines.join("\n"),
    };
  },
});
