"use client";

import { Badge } from "@/components/panelui/badge";
import {
  parseDateMs,
  type ShadowTradeComparison,
} from "@/lib/desk/behavioral-bias-engine";
import { formatCurrency } from "@/lib/common/formatting";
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

export function formatShortTime(ts: string): string {
  const ms = parseDateMs(ts);
  if (!Number.isFinite(ms) || ms <= 0) return ts.slice(0, 16);
  const formatted = formatDateTimeSeparated(ms, { separator: " " });
  return formatted === "—" ? ts.slice(0, 16) : formatted;
}

export function formatTradeTimeWindow(openTs: string, closeTs: string): string {
  const openMs = parseDateMs(openTs);
  const closeMs = parseDateMs(closeTs);
  if (!Number.isFinite(openMs) || openMs <= 0 || !Number.isFinite(closeMs) || closeMs <= 0) {
    return formatShortTime(closeTs || openTs);
  }
  return formatDateTimeRange(openMs, closeMs).replace(/ · /g, " ").replace(/ → /g, " - ");
}

export function formatSignedUsd(value: number): string {
  if (Math.abs(value) < 0.005) return "$0.00";
  return `${value > 0 ? "+" : ""}${formatCurrency(value)}`;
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
      <Badge variant="success" size="sm" className="font-medium">
        {isVi ? "Kỷ luật" : "Clean"}
      </Badge>
    );
  }

  const labelMap: Record<
    NonNullable<ShadowTradeComparison["ruleViolated"]>,
    { vi: string; en: string; variant: "info" | "warning" | "destructive" | "default" }
  > = {
    ProtectiveExit: { vi: "Bảo toàn", en: "Protect", variant: "info" },
    EarlyExit: { vi: "Chốt non", en: "Early exit", variant: "warning" },
    Revenge: { vi: "Trả thù", en: "Revenge", variant: "destructive" },
    FOMO: { vi: "FOMO", en: "FOMO", variant: "warning" },
    Disposition: { vi: "Gồng lỗ", en: "Disposition", variant: "destructive" },
    Anchoring: { vi: "Neo SL", en: "Anchoring", variant: "default" },
  };

  const entry = labelMap[rule];
  return (
    <Badge variant={entry.variant} size="sm" className="font-medium">
      {isVi ? entry.vi : entry.en}
    </Badge>
  );
}
