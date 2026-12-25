import { TOOLS } from "@/lib/ai/prompts/constants";

const labels = {
  [TOOLS.marketAnalyze]: ["Biểu đồ", "Chart"],
  [TOOLS.marketSmc]: ["Cấu trúc SMC", "SMC structure"],
  [TOOLS.marketCompare]: ["So sánh", "Comparison"],
  [TOOLS.marketScan]: ["Quét thị trường", "Market scan"],
  [TOOLS.marketSession]: ["Phiên", "Sessions"],
  [TOOLS.marketCalendar]: ["Lịch kinh tế", "Calendar"],
  [TOOLS.marketNews]: ["Tin tức", "News"],
  [TOOLS.accountSize]: ["Khối lượng", "Position size"],
  [TOOLS.accountRisk]: ["Rủi ro", "Exposure"],
  [TOOLS.accountJournal]: ["Nhật ký", "Journal"],
  [TOOLS.proprAccount]: ["Tài khoản Propr", "Propr account"],
  [TOOLS.tradeMemory]: ["Lịch sử thiết lập", "Trade memory"],
} satisfies Record<(typeof TOOLS)[keyof typeof TOOLS], [string, string]>;

function field(value: unknown, key: string) {
  if (!value || typeof value !== "object") return;
  const v = (value as Record<string, unknown>)[key];
  return typeof v === "string" ? v : undefined;
}

export function toolSummaryLabel(
  { toolName, args, result }: { toolName: string; args?: unknown; result?: unknown },
  isVi: boolean,
) {
  const kind = field(result, "kind");
  const mode = field(args, "mode");
  const tf = (field(result, "timeframe") || field(args, "timeframe"))?.toUpperCase();
  let label = Object.hasOwn(labels, toolName) ? labels[toolName as keyof typeof labels][isVi ? 0 : 1] : toolName;
  if (toolName === TOOLS.marketSmc) {
    if (kind === "forex_full" || (!kind && mode === "full")) return isVi ? "ICT đa khung" : "Multi-timeframe ICT";
    if (kind === "forex_interpret" || (!kind && mode === "score")) label = isVi ? "Điểm hợp lưu" : "Confluence";
  }
  return [label, tf].filter(Boolean).join(" ");
}
