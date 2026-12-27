import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";

export type ChartConfig = Record<
  string,
  { label: string; colors: { light: string[]; dark: string[] } }
>;

export const EMERALD = { light: ["#03624c"], dark: ["#00df81"] };
export const ROSE = { light: ["#e11d48"], dark: ["#f43f5e"] };
export const AMBER = { light: ["#d97706"], dark: ["#f59e0b"] };
export const PURPLE = { light: ["#9333ea"], dark: ["#a855f7"] };
export const CYAN = { light: ["#0891b2"], dark: ["#06b6d4"] };

export const SPARK_CONFIG_PROFIT = {
  value: { label: "Net P&L", colors: EMERALD },
} satisfies ChartConfig;

export const SPARK_CONFIG_LOSS = {
  value: { label: "Net P&L", colors: ROSE },
} satisfies ChartConfig;

export const WEEKLY_CONFIG = {
  wins: { label: "Wins", colors: EMERALD },
  losses: { label: "Losses", colors: ROSE },
} satisfies ChartConfig;

export const CUMULATIVE_CONFIG = {
  cumulativePnl: { label: "Cumulative P&L", colors: EMERALD },
  pnlPos: { label: "Cumulative Gain", colors: EMERALD },
  pnlNeg: { label: "Cumulative Loss", colors: ROSE },
  dayPnlPos: { label: "Daily Profit Bar", colors: EMERALD },
  dayPnlNeg: { label: "Daily Loss Bar", colors: ROSE },
} satisfies ChartConfig;

export const DAILY_CONFIG = {
  pnlPos: { label: "Profit", colors: EMERALD },
  pnlNeg: { label: "Loss", colors: ROSE },
  ma7: { label: "7-Day MA", colors: PURPLE },
  ma30: { label: "30-Day MA", colors: AMBER },
  linReg: { label: "Linear Regression", colors: CYAN },
} satisfies ChartConfig;

export const WIN_LOSS_CONFIG = {
  Win: { label: "Win", colors: EMERALD },
  Loss: { label: "Loss", colors: ROSE },
} satisfies ChartConfig;

export const CARD =
  `${FROSTED_CARD_SURFACE} rounded-2xl p-5 transition-[border-color,box-shadow] duration-200 hover:ring-1 hover:ring-primary/35 hover:border-primary/45 relative overflow-hidden`;
