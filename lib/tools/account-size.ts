import { tool, zodSchema } from "ai";
import { z } from "zod";

import { calculateLossPerLot, resolveForexSymbol } from "@/lib/forex/instruments";
import {
  AccountSourceSchema,
  formatToolModelOutput,
  loadAccountDataForTools,
} from "./shared";

export { calculateLossPerLot };

export const AccountSizeInputSchema = z.object({
  symbol: z
    .string()
    .describe("Sản phẩm giao dịch (vd: XAUUSD, EURUSD, GBPUSD, BTCUSD, USDJPY)."),
  entryPrice: z.number().describe("Mức giá dự định vào lệnh (Entry Price)."),
  slPrice: z.number().describe("Mức giá cắt lỗ (Stop Loss Price)."),
  riskPercent: z
    .number()
    .optional()
    .default(0.5)
    .describe("Phần trăm rủi ro tài khoản (mặc định 0.5 = 0.5%)."),
  riskAmountUsd: z
    .number()
    .optional()
    .describe("Số tiền rủi ro USD cố định (nếu truyền sẽ đè lên riskPercent)."),
  accountBalance: z
    .number()
    .optional()
    .describe("Số dư USD tùy chọn (bỏ trống sẽ tự lấy Equity từ MT5 hoặc Propr)."),
  source: AccountSourceSchema.optional()
    .default("auto")
    .describe("Nguồn số dư: auto | mt5 | propr."),
  accountId: z.string().optional().describe("ID tài khoản Propr nếu source='propr'."),
});

export type AccountSizeInput = z.infer<typeof AccountSizeInputSchema>;

export async function runAccountSize({
  symbol: rawSymbol,
  entryPrice,
  slPrice,
  riskPercent = 0.5,
  riskAmountUsd,
  accountBalance: customBalance,
  source = "auto",
  accountId,
}: AccountSizeInput) {
  const symbol = resolveForexSymbol(rawSymbol) || rawSymbol.toUpperCase();

  if (entryPrice <= 0 || slPrice <= 0) {
    return { error: "Mức giá Entry và Stop Loss phải là số dương hợp lệ." };
  }
  if (entryPrice === slPrice) {
    return { error: "Giá Entry và Stop Loss không thể bằng nhau." };
  }

  let balance = customBalance || 0;
  let balanceSource = "nhập thủ công";
  let providerLabel: "mt5" | "propr" | "manual" = customBalance ? "manual" : "mt5";
  let proprBindingBuffer: number | undefined;

  if (!balance || balance <= 0) {
    try {
      const accData = await loadAccountDataForTools({ source, accountId });
      providerLabel = accData.provider;
      if (accData.account) {
        balance = accData.account.equity || accData.account.balance || 0;
        if (accData.provider === "propr" && accData.proprSnapshot?.derivedRisk) {
          const r = accData.proprSnapshot.derivedRisk;
          proprBindingBuffer = r.bindingBufferUsd;
          balanceSource = `Propr ${accData.proprSnapshot.selectedAccount?.label ?? ""} (Equity: $${balance.toLocaleString()}, Buffer còn lại: $${r.bindingBufferUsd.toFixed(2)})`;
        } else {
          balanceSource = `MT5 MCP (${accData.source === "cached" ? "cached" : "live"} Equity: $${balance.toLocaleString()})`;
        }
      }
    } catch (e) {
      if (source === "propr") {
        return { error: e instanceof Error ? e.message : String(e) };
      }
      console.error("Failed to fetch account balance for sizing:", e);
    }
  }

  if (!balance || balance <= 0) {
    balance = 10000;
    balanceSource = "mặc định $10,000 (do chưa lấy được số dư live)";
  }

  const targetRiskDollars =
    riskAmountUsd && riskAmountUsd > 0
      ? riskAmountUsd
      : (balance * Math.max(riskPercent, 0.01)) / 100;

  const { lossPerLot, distancePips, unitLabel } = calculateLossPerLot(
    symbol,
    entryPrice,
    slPrice,
  );

  if (lossPerLot <= 0) {
    return { error: "Không tính được khoảng cách cắt lỗ hợp lệ." };
  }

  const rawLot = targetRiskDollars / lossPerLot;
  const recommendedLot = Math.max(0.01, Math.floor(rawLot * 100) / 100);
  const actualRiskUsd = parseFloat((recommendedLot * lossPerLot).toFixed(2));
  const actualRiskPercent = parseFloat(((actualRiskUsd / balance) * 100).toFixed(2));
  const direction = entryPrice > slPrice ? "BUY" : "SELL";

  const proprNote =
    proprBindingBuffer != null && actualRiskUsd > proprBindingBuffer * 0.5
      ? `\n• ⚠️ Cảnh báo quỹ Propr: Risk $${actualRiskUsd} chiếm >50% buffer còn lại ($${proprBindingBuffer.toFixed(2)}).`
      : "";

  const summaryVi =
    `Khối lượng đề xuất cho lệnh ${direction} ${symbol}: **${recommendedLot.toFixed(2)} Lot**.\n` +
    `• Giá Entry: ${entryPrice} | SL: ${slPrice} (Khoảng cách: ${unitLabel}).\n` +
    `• Mức rủi ro chấp nhận: $${targetRiskDollars.toFixed(2)} (${riskPercent}% của $${balance.toLocaleString()}).\n` +
    `• Rủi ro thực tế khi cắn SL: -$${actualRiskUsd.toFixed(2)} (${actualRiskPercent}% tài khoản).\n` +
    `• Nguồn số dư: ${balanceSource}.${proprNote}`;

  return {
    symbol,
    provider: providerLabel,
    direction,
    entryPrice,
    slPrice,
    riskPercent,
    lossPerLot,
    recommendedLot,
    targetRiskDollars: parseFloat(targetRiskDollars.toFixed(2)),
    actualRiskUsd,
    actualRiskPercent,
    accountBalance: balance,
    balanceSource,
    distancePips,
    unitLabel,
    summaryVi,
  };
}

export const accountSizeTool = tool({
  description:
    "Tính khối lượng lệnh (Lot size) theo % rủi ro hoặc USD cố định và khoảng cách SL. Tự động lấy Equity từ MT5 hoặc quỹ Propr.",
  inputSchema: zodSchema(AccountSizeInputSchema),
  execute: async (args: AccountSizeInput) => runAccountSize(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(
      output,
      (rec) => {
        if (typeof rec.summaryVi === "string") return rec.summaryVi;
        const dir = typeof rec.direction === "string" ? rec.direction : "";
        const sym = typeof rec.symbol === "string" ? rec.symbol : "";
        const lot = typeof rec.recommendedLot === "number" ? rec.recommendedLot : 0.01;
        return `Đề xuất: ${dir} ${sym} khối lượng ${lot} Lot.`;
      },
      { errorPrefix: "Lỗi tính khối lượng" },
    ),
});
