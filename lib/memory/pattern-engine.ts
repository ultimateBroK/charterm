/**
 * Verified backtest pattern analytics placeholder.
 *
 * Hardcoded win rates, R:R ratios, and sample counts were removed because they
 * were not backed by reproducible backtest queries. Only verified results from
 * real historical evaluations should populate this module.
 */

export type PatternSession = "ASIAN" | "LONDON" | "NY_AM" | "NY_PM" | "ALL";

export type PatternAnalyticsResult = {
  patternId: string;
  name: string;
  session: string;
  sessionTimeUtc7: string;
  winRate: number;
  avgRr: number;
  expectancy: number;
  sampleCount: number;
  status: "HIGH_PROBABILITY" | "MODERATE_PROBABILITY" | "CAUTION";
  confirmationSteps: string[];
  riskRules: string;
};

/**
 * Returns verified pattern analytics for a symbol and optional session filter.
 * Returns an empty array until backed by reproducible backtest runs.
 */
export function getPatternAnalytics(
  _symbol: string,
  _currentSessionFilter?: string,
): PatternAnalyticsResult[] {
  return [];
}

/**
 * Returns an empty brief so unverified statistics are never injected into AI context.
 */
export function getPatternStatsBrief(_symbol: string): string {
  return "";
}
