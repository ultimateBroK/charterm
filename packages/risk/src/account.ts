/** Minimal input contracts shared by broker adapters. Money is in account currency. */
export interface RiskAccount {
  balance: number;
  equity: number;
  floatingProfit?: number;
  initialBalance?: number;
  dailyStartingEquity?: number;
  name?: string;
  broker?: string;
  server?: string;
  isLive?: boolean;
}

export interface TradeCosts {
  commission?: number;
  swap?: number;
  fee?: number;
  storage?: number;
}

export function swapOf(trade: TradeCosts) {
  return Number(trade.swap) || Number(trade.storage) || 0;
}

export function commissionOf(trade: TradeCosts) {
  return Number(trade.commission) || Number(trade.fee) || 0;
}

export function netTradePnl(trade: TradeCosts & { profit: number }) {
  return (Number(trade.profit) || 0) + swapOf(trade) + commissionOf(trade);
}

export interface RiskTrade extends TradeCosts {
  ticket?: number;
  openTime?: string;
  closeTime: string;
  profit: number;
}

export interface RiskPosition {
  openTime: string;
}
