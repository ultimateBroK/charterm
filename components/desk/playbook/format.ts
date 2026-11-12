import type { PlaybookStageStatus } from "@/lib/playbook";

export function formatPlaybookPrice(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "n/a";
  return value.toFixed(Math.max(0, decimals));
}

export function statusTone(status: PlaybookStageStatus): string {
  if (status === "pass") return "border-emerald-500/50 text-emerald-300";
  if (status === "warn") return "border-amber-500/50 text-amber-300";
  return "border-red-500/50 text-red-300";
}

export function metricTone(tone?: "positive" | "warning" | "negative" | "neutral"): string {
  if (tone === "positive") return "text-emerald-300";
  if (tone === "warning") return "text-amber-300";
  if (tone === "negative") return "text-red-300";
  return "text-foreground";
}
