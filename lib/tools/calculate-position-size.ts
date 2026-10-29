import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchMt5FromMcp } from "@/lib/mt5/mcp-client";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import { resolveForexSymbol, calculatePipDifference } from "@/lib/forex/instruments";
import { getMt5DataForTools } from "@/lib/mt5/service";

export const CalculatePositionSizeInputSchema = z.object({
  symbol: z
    .string()
    .describe("Ký hiệu sản phẩm giao dịch (vd: XAUUSD, EURUSD, GBPUSD, BTCUSD, USDJPY...)"),
  entryPrice: z.number().describe("Mức giá dự định vào lệnh (Entry Price)"),
  slPrice: z.number().describe("Mức giá cắt lỗ (Stop Loss Price)"),
  riskPercent: z
    .number()
    .optional()
    .default(0.5)
    .describe("Phần trăm rủi ro tài khoản mong muốn (mặc định 0.5 = 0.5%)"),
  riskAmountUsd: z
    .number()
    .optional()
    .describe("Số tiền rủi ro bằng USD cố định (tùy chọn, nếu truyền vào sẽ đè lên riskPercent)"),
  accountBalance: z
    .number()
    .optional()
    .describe("Số dư tài khoản USD (tùy chọn, nếu không truyền sẽ tự động lấy từ MT5 MCP)"),
});

export type CalculatePositionSizeInput = z.infer<typeof CalculatePositionSizeInputSchema>;

/**
 * Calculates contract loss per 1.0 lot for standard financial instruments.
 */
export function calculateLossPerLot(
  symbol: string,
  entryPrice: number,
  slPrice: number,
): { lossPerLot: number; distancePips: number; unitLabel: string } {
  const priceDiff = Math.abs(entryPrice - slPrice);
  const cleanSymbol = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");

  let lossPerLot = 0;
  let distancePips = 0;
  let unitLabel = "pips";

  distancePips = calculatePipDifference(priceDiff, symbol);

  if (cleanSymbol.includes("XAU") || cleanSymbol.includes("GOLD")) {
    // Gold: 1 Lot = 100 Troy Oz. $1 movement = $100 per lot.
    lossPerLot = priceDiff * 100;
    unitLabel = "$" + priceDiff.toFixed(2) + " / " + distancePips + " pips";
  } else if (cleanSymbol.includes("BTC") || cleanSymbol.includes("ETH")) {
    lossPerLot = priceDiff;
    unitLabel = "$" + priceDiff.toFixed(1) + " USD";
  } else if (cleanSymbol.includes("JPY")) {
    // JPY pairs: 1 Lot = 100,000 units. 1 pip = 0.01 JPY.
    lossPerLot = (priceDiff / Math.max(entryPrice, 0.001)) * 100000;
    unitLabel = distancePips + " pips";
  } else {
    // Standard Forex (EURUSD, GBPUSD, AUDUSD, NZDUSD, USDCAD, USDCHF...): 1 Lot = 100,000 units.
    lossPerLot = priceDiff * 100000;
    unitLabel = distancePips + " pips";
  }
  lossPerLot = parseFloat(lossPerLot.toFixed(2));

  return { lossPerLot, distancePips, unitLabel };
}

export const calculatePositionSizeTool = tool({
  description:
    "Tính toán khối lượng lệnh (Lot size) chuẩn xác dựa trên % Rủi ro tài khoản (hoặc số tiền USD cố định) và khoảng cách Stop Loss. Tự động lấy số dư tài khoản từ MT5 MCP nếu không được truyền vào.",
  inputSchema: zodSchema(CalculatePositionSizeInputSchema),
  execute: async ({
    symbol: rawSymbol,
    entryPrice,
    slPrice,
    riskPercent = 0.5,
    riskAmountUsd,
    accountBalance: customBalance,
  }: CalculatePositionSizeInput) => {
    const symbol = resolveForexSymbol(rawSymbol) || rawSymbol.toUpperCase();

    if (entryPrice <= 0 || slPrice <= 0) {
      return { error: "Mức giá Entry và Stop Loss phải là số dương hợp lệ." };
    }

    if (entryPrice === slPrice) {
      return { error: "Giá Entry và Stop Loss không thể bằng nhau." };
    }

    let balance = customBalance || 0;
    let balanceSource = "nhập thủ công";

    if (!balance || balance <= 0) {
      try {
        const mt5Res = await getMt5DataForTools();
        if (mt5Res.success && mt5Res.account) {
          balance = mt5Res.account.equity || mt5Res.account.balance || 0;
          balanceSource = `MT5 MCP (${mt5Res.source === "cached" ? "cached" : "live"} Equity: $${balance.toLocaleString()})`;
        }
      } catch (e) {
        console.error("Failed to fetch balance from MT5 MCP", e);
      }
    }

    if (!balance || balance <= 0) {
      balance = 10000; // Default fallback to $10,000 demo if unavailable
      balanceSource = "mặc định $10,000 (do chưa lấy được số dư MT5)";
    }

    let targetRiskDollars = 0;
    if (riskAmountUsd && riskAmountUsd > 0) {
      targetRiskDollars = riskAmountUsd;
    } else {
      targetRiskDollars = (balance * Math.max(riskPercent, 0.01)) / 100;
    }

    const { lossPerLot, distancePips, unitLabel } = calculateLossPerLot(
      symbol,
      entryPrice,
      slPrice,
    );

    if (lossPerLot <= 0) {
      return { error: "Không tính được khoảng cách cắt lỗ hợp lệ." };
    }

    const rawLot = targetRiskDollars / lossPerLot;
    // Step lot is 0.01 on MT5
    const recommendedLot = Math.max(0.01, Math.floor(rawLot * 100) / 100);

    const actualRiskUsd = parseFloat((recommendedLot * lossPerLot).toFixed(2));
    const actualRiskPercent = parseFloat(((actualRiskUsd / balance) * 100).toFixed(2));

    const isBuy = entryPrice > slPrice;
    const direction = isBuy ? "BUY" : "SELL";

    const summaryVi =
      `Khối lượng đề xuất cho lệnh ${direction} ${symbol}: **${recommendedLot.toFixed(2)} Lot**.\n` +
      `• Giá Entry: ${entryPrice} | SL: ${slPrice} (Khoảng cách: ${unitLabel}).\n` +
      `• Mức rủi ro chấp nhận: $${targetRiskDollars.toFixed(2)} (${riskPercent}% của $${balance.toLocaleString()}).\n` +
      `• Rủi ro thực tế khi cắn SL: -$${actualRiskUsd.toFixed(2)} (${actualRiskPercent}% tài khoản).\n` +
      `• Nguồn số dư: ${balanceSource}.`;

    return {
      symbol,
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
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output && typeof output.error === "string") {
      return {
        type: "text",
        value: `Lỗi tính khối lượng: ${output.error}`,
      };
    }
    if ("summaryVi" in output && typeof output.summaryVi === "string") {
      return {
        type: "text",
        value: output.summaryVi,
      };
    }
    const direction = "direction" in output && typeof output.direction === "string" ? output.direction : "";
    const symbol = "symbol" in output && typeof output.symbol === "string" ? output.symbol : "";
    const lot = "recommendedLot" in output && typeof output.recommendedLot === "number" ? output.recommendedLot : 0.01;
    return {
      type: "text",
      value: `Đề xuất: ${direction} ${symbol} khối lượng ${lot} Lot.`,
    };
  },
});
