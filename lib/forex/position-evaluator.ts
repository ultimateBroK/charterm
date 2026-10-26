import type { OhlcBar } from "./analyze";
import { evaluateTradeAgainstCandles } from "@/lib/trading/execution/candle-trade-evaluator";

export type PositionType = "buy" | "sell";

export type PositionEvaluationOptions = {
  type: PositionType;
  symbol?: string;
  entryPrice?: number;
  tp?: number;
  sl?: number;
  entryTime?: string | number;
};

export type PositionEvaluationResult = {
  status: "TP_HIT" | "SL_HIT" | "OPEN";
  hitPrice?: number;
  hitTime?: string;
  hitBarIndex?: number;
  pipsGained?: number;
  currentPrice: number;
  highestHigh: number;
  lowestLow: number;
  distanceToTpPips?: number;
  distanceToSlPips?: number;
  summaryVi: string;
};

export function evaluatePosition(
  bars: OhlcBar[],
  options: PositionEvaluationOptions,
  decimals = 2,
): PositionEvaluationResult | null {
  if (!bars || bars.length === 0) return null;

  const result = evaluateTradeAgainstCandles({
    bars,
    type: options.type,
    symbol: options.symbol,
    entryPrice: options.entryPrice,
    tp: options.tp,
    sl: options.sl,
    entryTime: options.entryTime,
    decimals,
  });

  if (!result) return null;

  const { type } = options;
  let summaryVi = "";
  if (result.status === "TP_HIT") {
    summaryVi = `Lệnh ${type.toUpperCase()} ĐÃ ĐÓNG BẰNG TP (Giá nến chạm ${result.hitPrice}${result.hitTime ? ` lúc ${result.hitTime}` : ""})`;
  } else if (result.status === "SL_HIT") {
    summaryVi = `Lệnh ${type.toUpperCase()} ĐÃ ĐÓNG BẰNG SL (Giá nến chạm ${result.hitPrice}${result.hitTime ? ` lúc ${result.hitTime}` : ""})`;
  } else {
    summaryVi = `Lệnh ${type.toUpperCase()} ĐANG CHẠY (Giá hiện tại ${result.currentPrice}, cực trị Low=${result.lowestLow}, High=${result.highestHigh})`;
  }

  return {
    status: result.status,
    hitPrice: result.hitPrice,
    hitTime: result.hitTime,
    hitBarIndex: result.hitBarIndex,
    pipsGained: result.pipsGained,
    currentPrice: result.currentPrice,
    highestHigh: result.highestHigh,
    lowestLow: result.lowestLow,
    distanceToTpPips: result.distanceToTpPips,
    distanceToSlPips: result.distanceToSlPips,
    summaryVi,
  };
}
