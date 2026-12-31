"use client";

import {
  parseDateMs,
  type ShadowTradeComparison,
} from "@/lib/desk/behavioral-bias-engine";
import { formatUsd } from "@charterm/ui/format";
import { formatDateTimeRange, formatDateTimeSeparated } from "@/lib/time/display";

export type DataSourceMode = "live" | "demo";
export type SortMode = "recent" | "oldest" | "delta" | "actual";
export type ViolationFilter =
  | "all"
  | "violations-only"
  | "disciplined-only"
  | "EarlyExit"
  | "Revenge"
  | "FOMO"
  | "Disposition"
  | "Anchoring"
  | "ProtectiveExit";

export type BiasKey =
  | "EarlyExit"
  | "Disposition"
  | "ProtectiveExit"
  | "Revenge"
  | "FOMO"
  | "Anchoring";

export interface RankedBiasRow {
  key: BiasKey;
  code: string;
  labelVi: string;
  labelEn: string;
  count: number;
  absImpactUsd: number;
  signedDeltaUsd: number;
  savedUsd: number;
  missedUsd: number;
  metricTag: string | null;
  isViolationTone: boolean;
}

export const BIAS_CATALOG: Array<{
  key: BiasKey;
  code: string;
  labelVi: string;
  labelEn: string;
  isViolationTone: boolean;
}> = [
  { key: "EarlyExit", code: "EE", labelVi: "Chốt lời non", labelEn: "Early Profit Exit", isViolationTone: true },
  { key: "Disposition", code: "DP", labelVi: "Gồng lỗ / Cắt lãi", labelEn: "Disposition Effect", isViolationTone: true },
  { key: "Revenge", code: "RV", labelVi: "Giao dịch trả thù", labelEn: "Revenge Trading", isViolationTone: true },
  { key: "FOMO", code: "FM", labelVi: "FOMO đuổi nến", labelEn: "FOMO Chasing", isViolationTone: true },
  { key: "Anchoring", code: "AN", labelVi: "Neo giá / Dời SL", labelEn: "Anchoring Bias", isViolationTone: true },
  { key: "ProtectiveExit", code: "PE", labelVi: "Thoát bảo toàn vốn", labelEn: "Protective Exit", isViolationTone: false },
];

export function formatShortTime(ts: string, timeZone?: string): string {
  const ms = parseDateMs(ts);
  if (!Number.isFinite(ms) || ms <= 0) return ts.slice(0, 16);
  const formatted = formatDateTimeSeparated(ms, { separator: " ", timeZone });
  return formatted === "—" ? ts.slice(0, 16) : formatted;
}

export function formatTradeTimeWindow(openTs: string, closeTs: string, timeZone?: string): string {
  const openMs = parseDateMs(openTs);
  const closeMs = parseDateMs(closeTs);
  if (!Number.isFinite(openMs) || openMs <= 0 || !Number.isFinite(closeMs) || closeMs <= 0) {
    return formatShortTime(closeTs || openTs, timeZone);
  }
  return formatDateTimeRange(openMs, closeMs, { timeZone }).replace(/ · /g, " ").replace(/ → /g, " - ");
}

export function formatSignedUsd(value: number): string {
  return formatUsd(value, { locale: "en-US", sign: "exceptZero" });
}

export function RuleBadge({
  rule,
  isVi,
}: {
  rule: ShadowTradeComparison["ruleViolated"];
  isVi: boolean;
}) {
  if (!rule) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground/85 whitespace-nowrap">
        <span className="size-1.5 rounded-full bg-bull shrink-0" />
        {isVi ? "Kỷ luật" : "Clean"}
      </span>
    );
  }

  const labelMap: Record<
    NonNullable<ShadowTradeComparison["ruleViolated"]>,
    { vi: string; en: string; dot: string }
  > = {
    ProtectiveExit: { vi: "Bảo toàn", en: "Protect", dot: "bg-info" },
    EarlyExit: { vi: "Chốt non", en: "Early exit", dot: "bg-warn" },
    Revenge: { vi: "Trả thù", en: "Revenge", dot: "bg-bear" },
    FOMO: { vi: "FOMO", en: "FOMO", dot: "bg-warn" },
    Disposition: { vi: "Gồng lỗ", en: "Disposition", dot: "bg-bear" },
    Anchoring: { vi: "Neo SL", en: "Anchoring", dot: "bg-muted-foreground" },
  };

  const entry = labelMap[rule];
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-micro font-medium bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground/85 whitespace-nowrap">
      <span className={`size-1.5 rounded-full shrink-0 ${entry.dot}`} />
      {isVi ? entry.vi : entry.en}
    </span>
  );
}
