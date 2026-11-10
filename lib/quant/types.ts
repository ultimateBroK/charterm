import type { OhlcBar } from "@/lib/forex/analyze";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";

export type QuantStageId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type QuantStatus = "ok" | "warning" | "danger" | "neutral";
export type QuantStageStatus = "pass" | "warn" | "fail";

export interface QuantStageInfo {
  id: QuantStageId;
  title: string;
  titleVi: string;
  summary: string;
  summaryVi: string;
  iconName: string;
}

export interface FormulaParam {
  key: string;
  label: string;
  labelVi: string;
  defaultValue: number;
  min?: number;
  max?: number;
  step?: number;
  description?: string;
  descriptionVi?: string;
}

export interface QuantFormulaResult {
  value: number | string | boolean;
  numericValue?: number;
  formatted: string;
  status: QuantStatus;
  note?: string;
  noteVi?: string;
  details?: Record<string, number | string | boolean | number[] | undefined>;
}

export interface OrderBookProxy {
  spreadPips: number;
  bidDepth: number;
  askDepth: number;
  bestBid?: number;
  bestAsk?: number;
}

export interface QuantContext {
  bars: OhlcBar[];
  symbol: string;
  timeframe: string;
  accountBalance: number;
  riskPercent: number;
  recentTrades: BacktestTrade[];
  orderBookProxy?: OrderBookProxy;
  currentPrice?: number;
}

export interface FormulaDefinition {
  id: string; // e.g. "1.1", "3.2"
  stageId: QuantStageId;
  name: string;
  nameVi: string;
  formulaLatex: string;
  summary: string;
  summaryVi: string;
  example: string;
  failsWhen: string;
  failsWhenVi: string;
  inputParams: FormulaParam[];
  compute: (params: Record<string, number>, context: QuantContext) => QuantFormulaResult;
}

export interface QuantStageResult {
  stageId: QuantStageId;
  title: string;
  titleVi: string;
  status: QuantStageStatus;
  score: number; // 0-100
  summary: string;
  summaryVi: string;
  formulas: Array<QuantFormulaResult & { formulaId: string; name: string; nameVi: string }>;
}

export interface QuantTelemetryReport {
  timestamp: number;
  symbol: string;
  timeframe: string;
  barsCount: number;
  tradesCount: number;
  overallStatus: QuantStageStatus;
  stages: QuantStageResult[];
  summaryMetrics: {
    sharpe: number;
    ev: number;
    maxDrawdown: number;
    winRate: number;
    halfKelly: number;
    regime: string;
    killSwitchTripped: boolean;
  };
}
