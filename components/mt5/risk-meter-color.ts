import type { RiskStatusLevel } from "@/lib/mt5/risk-calc";

export function riskStatusToMeterColor(status: RiskStatusLevel): "success" | "warning" | "destructive" {
  if (status === "safe") return "success";
  if (status === "warning") return "warning";
  return "destructive";
}
