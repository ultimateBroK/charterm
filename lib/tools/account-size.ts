import { tool, zodSchema } from "ai";
import { z } from "zod";

import { calculateLossPerLot, resolveForexSymbol } from "@/lib/forex/instruments";
import {
  AccountSourceSchema,
  formatToolModelOutput,
  loadAccountDataForTools,
} from "./shared";

export { calculateLossPerLot };

export const AccountSizeScenarioSchema = z.object({
  label: z.string().optional().describe("Nhãn kịch bản tùy chọn (vd: SELL, BUY)."),
  entryPrice: z.number().describe("Mức giá dự định vào lệnh (Entry Price)."),
  slPrice: z.number().describe("Mức giá cắt lỗ (Stop Loss Price)."),
  riskPercent: z.number().optional().describe("Phần trăm rủi ro cho kịch bản này."),
  riskAmountUsd: z.number().optional().describe("Số tiền rủi ro USD cố định cho kịch bản này."),
});

export const AccountSizeInputSchema = z.object({
  symbol: z
    .string()
    .describe("Sản phẩm giao dịch (vd: XAUUSD, EURUSD, GBPUSD, BTCUSD, USDJPY)."),
  entryPrice: z.number().optional().describe("Mức giá dự định vào lệnh (Entry Price)."),
  slPrice: z.number().optional().describe("Mức giá cắt lỗ (Stop Loss Price)."),
  scenarios: z
    .array(AccountSizeScenarioSchema)
    .optional()
    .describe("Danh sách nhiều kịch bản (vd: SELL và BUY) để tính trong 1 lần gọi duy nhất."),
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
  scenarios,
  riskPercent = 0.5,
  riskAmountUsd,
  accountBalance: customBalance,
  source = "auto",
  accountId,
}: AccountSizeInput) {
  const symbol = resolveForexSymbol(rawSymbol) || rawSymbol.toUpperCase();

  const scenarioList =
    Array.isArray(scenarios) && scenarios.length > 0
      ? scenarios
      : entryPrice != null && slPrice != null
        ? [{ entryPrice, slPrice, riskPercent, riskAmountUsd }]
        : [];

  if (scenarioList.length === 0) {
    return { error: "Cần truyền entryPrice & slPrice hoặc danh sách scenarios hợp lệ." };
  }

  for (const item of scenarioList) {
    if (item.entryPrice <= 0 || item.slPrice <= 0) {
      return { error: "Mức giá Entry và Stop Loss phải là số dương hợp lệ." };
    }
    if (item.entryPrice === item.slPrice) {
      return { error: "Giá Entry và Stop Loss không thể bằng nhau." };
    }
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

  const computedScenarios = scenarioList.map((item) => {
    const itemRiskPct = item.riskPercent ?? riskPercent;
    const itemRiskUsdOverride = item.riskAmountUsd ?? riskAmountUsd;
    const targetRiskDollars =
      itemRiskUsdOverride && itemRiskUsdOverride > 0
        ? itemRiskUsdOverride
        : (balance * Math.max(itemRiskPct, 0.01)) / 100;

    const { lossPerLot, distancePips, unitLabel } = calculateLossPerLot(
      symbol,
      item.entryPrice,
      item.slPrice,
    );
    if (lossPerLot <= 0) {
      return null;
    }

    const rawLot = targetRiskDollars / lossPerLot;
    const recommendedLot = Math.max(0.01, Math.floor(rawLot * 100) / 100);
    const actualRiskUsd = parseFloat((recommendedLot * lossPerLot).toFixed(2));
    const actualRiskPercent = parseFloat(((actualRiskUsd / balance) * 100).toFixed(2));
    const direction = item.entryPrice > item.slPrice ? "BUY" : "SELL";

    return {
      label: item.label || direction,
      direction,
      entryPrice: item.entryPrice,
      slPrice: item.slPrice,
      riskPercent: itemRiskPct,
      lossPerLot,
      recommendedLot,
      targetRiskDollars: parseFloat(targetRiskDollars.toFixed(2)),
      actualRiskUsd,
      actualRiskPercent,
      distancePips,
      unitLabel,
    };
  });

  if (computedScenarios.some((s) => s === null)) {
    return { error: "Không tính được khoảng cách cắt lỗ hợp lệ." };
  }

  const validScenarios = computedScenarios.filter(
    (s): s is NonNullable<typeof s> => s !== null,
  );
  const primary = validScenarios[0]!;

  const proprNote =
    proprBindingBuffer != null && primary.actualRiskUsd > proprBindingBuffer * 0.5
      ? `\n• ⚠️ Cảnh báo quỹ Propr: Risk $${primary.actualRiskUsd} chiếm >50% buffer còn lại ($${proprBindingBuffer.toFixed(2)}).`
      : "";

  const summaryVi =
    validScenarios.length === 1
      ? `Khối lượng đề xuất cho lệnh ${primary.direction} ${symbol}: **${primary.recommendedLot.toFixed(2)} Lot**.\n` +
        `• Giá Entry: ${primary.entryPrice} | SL: ${primary.slPrice} (Khoảng cách: ${primary.unitLabel}).\n` +
        `• Mức rủi ro chấp nhận: $${primary.targetRiskDollars.toFixed(2)} (${primary.riskPercent}% của $${balance.toLocaleString()}).\n` +
        `• Rủi ro thực tế khi cắn SL: -$${primary.actualRiskUsd.toFixed(2)} (${primary.actualRiskPercent}% tài khoản).\n` +
        `• Nguồn số dư: ${balanceSource}.${proprNote}`
      : `Khối lượng đề xuất cho ${symbol} (${validScenarios.length} kịch bản, nguồn: ${balanceSource}):\n` +
        validScenarios
          .map(
            (s) =>
              `• ${s.label} (${s.direction}) Entry ${s.entryPrice} → SL ${s.slPrice} (${s.unitLabel}): **${s.recommendedLot.toFixed(2)} Lot** (Risk thực: -$${s.actualRiskUsd.toFixed(2)} / ${s.actualRiskPercent}%)`,
          )
          .join("\n") +
        proprNote;

  return {
    symbol,
    provider: providerLabel,
    direction: primary.direction,
    entryPrice: primary.entryPrice,
    slPrice: primary.slPrice,
    riskPercent: primary.riskPercent,
    lossPerLot: primary.lossPerLot,
    recommendedLot: primary.recommendedLot,
    targetRiskDollars: primary.targetRiskDollars,
    actualRiskUsd: primary.actualRiskUsd,
    actualRiskPercent: primary.actualRiskPercent,
    accountBalance: balance,
    balanceSource,
    distancePips: primary.distancePips,
    unitLabel: primary.unitLabel,
    ...(validScenarios.length > 1 ? { scenarios: validScenarios } : {}),
    summaryVi,
  };
}

export const accountSizeTool = tool({
  description:
    "Tính khối lượng lệnh (Lot size) theo % rủi ro hoặc USD cố định và khoảng cách SL. Tự động lấy Equity từ MT5 hoặc quỹ Propr. Hỗ trợ truyền mảng `scenarios` để tính nhiều kịch bản (BUY + SELL) trong 1 lần gọi duy nhất — KHÔNG gọi tool lặp lại cho từng kịch bản.",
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
