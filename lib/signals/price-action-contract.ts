import contract from "@/crates/charterm_core/src/price_action/contract.json";
import { FOREX_PAIRS, getPipSize } from "@charterm/market-data/instruments";

type Setup = keyof typeof contract.setups;
export type PriceActionSetupType = Setup | "none";
export type ExecutionModel = keyof typeof contract.execution;
export const MIN_EXECUTABLE_SCORE = contract.minExecutableScore;
export const MIN_REWARD_RISK = contract.minRewardRisk;
export const SETUPS = { ...contract.setups, none: { code: -1, priority: 0 } };
export const RANKED_SETUPS: readonly Setup[] = (Object.keys(contract.setups) as Setup[])
  .sort((a, b) => SETUPS[b].priority - SETUPS[a].priority);

export function qualifiesForExecution(grade: string, score: number, htfScore: number, rr: number) {
  return grade === "A" && score >= MIN_EXECUTABLE_SCORE && htfScore >= 1 && rr >= MIN_REWARD_RISK;
}

const SHORT_SWING_FRAMES = new Set(["m1", "m2", "m3", "m5", "m10", "m15", "m30", "m45", "h1"]);

export function priceActionParameters(symbol: string, timeframe: string, model: ExecutionModel, decimals?: number) {
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const symbolClass = clean.includes("XAU") || clean.includes("GOLD") ? 1
    : clean.includes("BTC") || clean.includes("ETH") ? 3
    : clean.includes("JPY") ? 2 : 0;
  const pair = FOREX_PAIRS[clean as keyof typeof FOREX_PAIRS];
  const tf = timeframe.toLowerCase().trim();
  return {
    symbolClass,
    decimals: decimals ?? pair?.decimals ?? (symbolClass === 0 ? 5 : symbolClass === 2 ? 3 : 2),
    pipSize: getPipSize(symbol),
    execCode: contract.execution[model] ?? contract.execution.confirmation,
    ltfSwingLen: SHORT_SWING_FRAMES.has(tf) ? 5 : 6,
    isIntradayTf: tf.startsWith("m") || tf === "h1" || tf === "h2" || tf === "h4",
  };
}
