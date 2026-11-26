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

export function formatVoidReasonShort(
  signal: { status: TrackedSignalStatus; maxPendingBars: number },
  isVi: boolean,
): string {
  switch (signal.status) {
    case "CHASED":
      return isVi ? "Chạy >65% tới TP1" : "Ran >65% to TP1";
    case "INVALIDATED":
      return isVi ? "Phá SL trước khớp" : "SL breached pre-fill";
    case "EXPIRED":
      return isVi ? `Hết hạn (${signal.maxPendingBars} nến)` : `Expired (${signal.maxPendingBars}b)`;
    case "CANCELLED":
      return isVi ? "Hủy thủ công" : "Cancelled manually";
    default:
      return "";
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

export function isBarAlignedTimestamp(
  ts: number | string | null | undefined,
  timeframe?: string,
): boolean {
  if (ts == null) return false;
  const ms = typeof ts === "number" ? (ts < 1e11 ? ts * 1000 : ts) : Date.parse(ts);
  if (!Number.isFinite(ms) || ms <= 0) return false;
  const tfMinMap: Record<string, number> = {
    m1: 1,
    m3: 3,
    m5: 5,
    m15: 15,
    m30: 30,
    h1: 60,
    h4: 240,
  };
  const stepMs = (tfMinMap[(timeframe ?? "m5").toLowerCase()] ?? 5) * 60_000;
  return ms % stepMs === 0;
}

/**
 * Displays live-tick timestamps with seconds (`21:57:14 23-11`) and marks
 * closed-bar reconstructed timestamps with a leading tilde (`~21:55 23-11`).
 */
export function formatSignalTimestampDetailed(
  ts: number | string | null | undefined,
  options?: { timeframe?: string; includeDate?: boolean; markBarReplay?: boolean },
): { text: string; isLiveTick: boolean } {
  if (ts == null) return { text: "—", isLiveTick: false };
  const ms = typeof ts === "number" ? (ts < 1e11 ? ts * 1000 : ts) : Date.parse(ts);
  if (!Number.isFinite(ms) || ms <= 0) return { text: "—", isLiveTick: false };

  const d = new Date(ms);
  const hasSeconds = d.getSeconds() !== 0 || !isBarAlignedTimestamp(ms, options?.timeframe);
  const includeDate = options?.includeDate ?? true;
  const markBarReplay = options?.markBarReplay ?? true;

  try {
    const formatted = new Intl.DateTimeFormat("vi-VN", {
      ...(includeDate ? { day: "2-digit", month: "2-digit" } : {}),
      hour: "2-digit",
      minute: "2-digit",
      ...(hasSeconds ? { second: "2-digit" } : {}),
      hourCycle: "h23",
    }).format(d);
    return {
      text: !hasSeconds && markBarReplay ? `~${formatted}` : formatted,
      isLiveTick: hasSeconds,
    };
  } catch {
    const iso = d.toISOString();
    const clock = hasSeconds ? iso.slice(11, 19) : iso.slice(11, 16);
    const datePart = includeDate ? ` ${iso.slice(8, 10)}-${iso.slice(5, 7)}` : "";
    return {
      text: `${!hasSeconds && markBarReplay ? "~" : ""}${clock}${datePart}`,
      isLiveTick: hasSeconds,
    };
  }
}

export function formatSignalDuration(
  startTs: number | string | null | undefined,
  endTs: number | string | null | undefined,
): string {
  if (startTs == null || endTs == null) return "";
  const s = typeof startTs === "number" ? (startTs < 1e11 ? startTs * 1000 : startTs) : Date.parse(startTs);
  const e = typeof endTs === "number" ? (endTs < 1e11 ? endTs * 1000 : endTs) : Date.parse(endTs);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return "";
  const totalMins = Math.max(1, Math.round((e - s) / 60_000));
  if (totalMins < 60) return `${totalMins}m`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours < 24) return mins > 0 ? `${hours}h${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d${remHours}h` : `${days}d`;
}

export interface ParsedScorecardItem {
  id: string;
  name: string;
  nameVi: string;
  maxScore: number;
  score: number;
  reason: string;
  reasonVi: string;
}

export interface ParsedScorecardSummary {
  htfBias: "bullish" | "bearish" | "neutral" | null;
  htfScore: number | null;
  items: ParsedScorecardItem[];
}

export function parseScorecardSummary(scorecardJson: string | null | undefined): ParsedScorecardSummary {
  if (!scorecardJson) return { htfBias: null, htfScore: null, items: [] };
  try {
    const parsed = JSON.parse(scorecardJson) as {
      htfBias?: string;
      items?: ParsedScorecardItem[];
    };
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    const htfItem = items.find((item) => item.id === "htf_structure");
    const rawBias = parsed?.htfBias;
    const htfBias =
      rawBias === "bullish" || rawBias === "bearish" || rawBias === "neutral" ? rawBias : null;
    return {
      htfBias,
      htfScore: typeof htfItem?.score === "number" ? htfItem.score : null,
      items,
    };
  } catch {
    return { htfBias: null, htfScore: null, items: [] };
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
