import type { TrackedSignalStatus } from "@/lib/signals/signal-lifecycle";

export type SignalBadgeVariant = "success" | "destructive" | "warning" | "secondary" | "outline";

export function signalStatusBadgeVariant(status: TrackedSignalStatus): SignalBadgeVariant {
  switch (status) {
    case "TP1_HIT":
    case "TP2_HIT":
    case "BE_HIT":
      return "success";
    case "SL_HIT":
    case "INVALIDATED":
      return "destructive";
    case "PENDING":
    case "CHASED":
      return "warning";
    case "ACTIVE":
      return "secondary";
    case "EXPIRED":
    case "CANCELLED":
      return "outline";
  }
}

export function signalStatusShortLabel(status: TrackedSignalStatus, isVi: boolean): string {
  switch (status) {
    case "PENDING":
      return isVi ? "Chờ khớp" : "Pending";
    case "ACTIVE":
      return isVi ? "Đã khớp" : "Filled";
    case "TP1_HIT":
      return isVi ? "TP1 · SL=BE" : "TP1 · BE";
    case "TP2_HIT":
      return isVi ? "Cắn TP2" : "TP2 Hit";
    case "BE_HIT":
      return isVi ? "TP1 + BE" : "TP1 + BE";
    case "SL_HIT":
      return isVi ? "Dính SL" : "SL Hit";
    case "INVALIDATED":
      return isVi ? "Vô hiệu" : "Invalid";
    case "CHASED":
      return isVi ? "Đuổi giá" : "Chased";
    case "EXPIRED":
      return isVi ? "Hết hạn" : "Expired";
    case "CANCELLED":
      return isVi ? "Đã hủy" : "Cancelled";
  }
}

export function formatSignalTimestamp(ts: number | string | null | undefined): string {
  if (ts == null) return "—";
  const ms = typeof ts === "number" ? (ts < 1e11 ? ts * 1000 : ts) : Date.parse(ts);
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(5, 16).replace("T", " ");
  }
}

export function formatSignalClock(ts: number | string | null | undefined): string {
  if (ts == null) return "";
  const ms = typeof ts === "number" ? (ts < 1e11 ? ts * 1000 : ts) : Date.parse(ts);
  if (!Number.isFinite(ms) || ms <= 0) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(11, 16);
  }
}

export function formatSignedR(r: number | null | undefined): string {
  if (r == null || !Number.isFinite(r)) return "0.00R";
  return `${r >= 0 ? "+" : ""}${r.toFixed(2)}R`;
}

export function formatBacktestExitBadge(
  exitReason: "tp2_hit" | "be_after_tp1" | "take_profit" | "stop_loss" | "end_of_data",
  isVi: boolean,
): { label: string; variant: SignalBadgeVariant } {
  switch (exitReason) {
    case "tp2_hit":
      return { label: "TP2", variant: "success" };
    case "take_profit":
      return { label: "TP1", variant: "success" };
    case "be_after_tp1":
      return { label: "TP1+BE", variant: "success" };
    case "stop_loss":
      return { label: "SL", variant: "destructive" };
    case "end_of_data":
      return { label: isVi ? "Đóng cuối" : "EOD", variant: "outline" };
  }
}
