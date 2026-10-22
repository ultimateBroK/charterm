import type { OhlcBar } from "./analyze";
import { getPipMultiplier } from "./instruments";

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

  const currentPrice = bars[bars.length - 1]!.close;
  let relevantBars = bars;
  if (options.entryTime) {
    const entryTs =
      typeof options.entryTime === "number"
        ? options.entryTime
        : new Date(options.entryTime).getTime();
    if (!isNaN(entryTs)) {
      const filtered = bars.filter((b) => (b.timestamp ?? 0) >= entryTs);
      if (filtered.length > 0) {
        relevantBars = filtered;
      }
    }
  }

  const highestHigh = Math.max(...relevantBars.map((b) => b.high));
  const lowestLow = Math.min(...relevantBars.map((b) => b.low));

  const pipsMultiplier = options.symbol
    ? getPipMultiplier(options.symbol)
    : decimals === 3 || decimals === 5
      ? 10000
      : decimals === 1
        ? 10
        : 100;
  let status: "TP_HIT" | "SL_HIT" | "OPEN" = "OPEN";
  let hitPrice: number | undefined;
  let hitTime: string | undefined;
  let hitBarIndex: number | undefined;

  const { type, tp, sl, entryPrice } = options;

  for (let i = 0; i < relevantBars.length; i++) {
    const bar = relevantBars[i]!;
    if (type === "sell") {
      if (sl != null && bar.high >= sl) {
        status = "SL_HIT";
        hitPrice = bar.high;
        hitBarIndex = i;
        if (bar.timestamp) hitTime = new Date(bar.timestamp).toISOString();
        break;
      }
      if (tp != null && bar.low <= tp) {
        status = "TP_HIT";
        hitPrice = bar.low;
        hitBarIndex = i;
        if (bar.timestamp) hitTime = new Date(bar.timestamp).toISOString();
        break;
      }
    } else {
      if (sl != null && bar.low <= sl) {
        status = "SL_HIT";
        hitPrice = bar.low;
        hitBarIndex = i;
        if (bar.timestamp) hitTime = new Date(bar.timestamp).toISOString();
        break;
      }
      if (tp != null && bar.high >= tp) {
        status = "TP_HIT";
        hitPrice = bar.high;
        hitBarIndex = i;
        if (bar.timestamp) hitTime = new Date(bar.timestamp).toISOString();
        break;
      }
    }
  }

  let pipsGained: number | undefined;
  if (entryPrice != null) {
    const pDiff = type === "buy" ? currentPrice - entryPrice : entryPrice - currentPrice;
    pipsGained = Math.round(pDiff * pipsMultiplier * 10) / 10;
  }

  let distanceToTpPips: number | undefined;
  if (tp != null) {
    const tpDiff = type === "buy" ? tp - currentPrice : currentPrice - tp;
    distanceToTpPips = Math.round(tpDiff * pipsMultiplier * 10) / 10;
  }

  let distanceToSlPips: number | undefined;
  if (sl != null) {
    const slDiff = type === "buy" ? currentPrice - sl : sl - currentPrice;
    distanceToSlPips = Math.round(slDiff * pipsMultiplier * 10) / 10;
  }

  let summaryVi = "";
  if (status === "TP_HIT") {
    summaryVi = `Lệnh ${type.toUpperCase()} ĐÃ ĐÓNG BẰNG TP (Giá nến chạm ${hitPrice}${hitTime ? ` lúc ${hitTime}` : ""})`;
  } else if (status === "SL_HIT") {
    summaryVi = `Lệnh ${type.toUpperCase()} ĐÃ ĐÓNG BẰNG SL (Giá nến chạm ${hitPrice}${hitTime ? ` lúc ${hitTime}` : ""})`;
  } else {
    summaryVi = `Lệnh ${type.toUpperCase()} ĐANG CHẠY (Giá hiện tại ${currentPrice}, cực trị Low=${lowestLow}, High=${highestHigh})`;
  }

  return {
    status,
    hitPrice,
    hitTime,
    hitBarIndex,
    pipsGained,
    currentPrice,
    highestHigh,
    lowestLow,
    distanceToTpPips,
    distanceToSlPips,
    summaryVi,
  };
}
