import { z } from "zod";

import { FOREX_PAIRS, resolveForexSymbol } from "@/lib/forex/instruments";
import { getMt5DataForTools } from "@/lib/mt5/service";
import type {
  Mt5AccountSummary,
  Mt5HistoryTrade,
  Mt5Position,
} from "@/lib/mt5/types";
import { fetchProprSnapshot } from "@/lib/propr/account-service";
import { adaptProprSnapshotToMt5 } from "@/lib/propr/mt5-adapter";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import type { ProprPortfolioSnapshot } from "@/lib/propr/types";
import { getProprWsHub } from "@/lib/propr/ws-hub";

export const AccountSourceSchema = z.enum(["auto", "mt5", "propr"]);
export type AccountSource = z.infer<typeof AccountSourceSchema>;

export const HistoryPeriodSchema = z.enum(["today", "this_week", "this_month", "all"]);
export type HistoryPeriod = z.infer<typeof HistoryPeriodSchema>;

export function getSymbolDecimals(symbol: string): number {
  const resolved = resolveForexSymbol(symbol);
  if (resolved) return FOREX_PAIRS[resolved].decimals;
  const upper = symbol.toUpperCase();
  if (upper.includes("JPY") || upper.includes("XAU")) return 2;
  return 5;
}

export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  const results = new Array<R>(items.length);
  let cursor = 0;

  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        results[idx] = await worker(items[idx]!, idx);
      }
    }),
  );

  return results;
}

export function formatToolModelOutput(
  output: unknown,
  onValid: (rec: Record<string, unknown>) => string,
  opts?: { emptyText?: string; errorPrefix?: string },
): { type: "text"; value: string } {
  if (!output || typeof output !== "object") {
    return {
      type: "text",
      value: String(output ?? opts?.emptyText ?? "No data"),
    };
  }
  const rec = output as Record<string, unknown>;
  if (typeof rec.error === "string") {
    const prefix = opts?.errorPrefix ?? "Tool error";
    return {
      type: "text",
      value: `${prefix}: ${rec.error || "Unknown error"}`,
    };
  }
  return {
    type: "text",
    value: onValid(rec),
  };
}

export function filterHistoryByPeriod(
  history: readonly Mt5HistoryTrade[],
  period: HistoryPeriod,
  now = new Date(),
): Mt5HistoryTrade[] {
  if (period === "all") return [...history];

  if (period === "today") {
    const todayStr = now.toISOString().split("T")[0]!;
    return history.filter(
      (h) => h.closeTime.startsWith(todayStr) || Boolean(h.openTime?.startsWith(todayStr)),
    );
  }

  if (period === "this_week") {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay() || 7;
    startOfWeek.setDate(startOfWeek.getDate() - day + 1);
    startOfWeek.setHours(0, 0, 0, 0);
    const startMs = startOfWeek.getTime();
    return history.filter((h) => {
      const t = new Date(h.closeTime || h.openTime || "").getTime();
      return t >= startMs;
    });
  }

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return history.filter((h) => {
    const t = new Date(h.closeTime || h.openTime || "").getTime();
    return t >= startOfMonth;
  });
}

export interface UnifiedAccountData {
  provider: "mt5" | "propr";
  source: string;
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  proprSnapshot?: ProprPortfolioSnapshot;
}

async function fetchProprUnified(accountId?: string): Promise<UnifiedAccountData | null> {
  if (!loadProprCredentials()) return null;
  const liveMarks = getProprWsHub().getLatestMarks();
  const snapshot = await fetchProprSnapshot({
    accountId: accountId?.trim() || null,
    liveMarks,
  });
  if (!snapshot.configured || !snapshot.selectedAccount) return null;
  const adapted = adaptProprSnapshotToMt5(snapshot, liveMarks);
  if (!adapted) return null;
  return {
    provider: "propr",
    source: `propr-${snapshot.env}`,
    account: adapted.account,
    positions: adapted.positions,
    history: adapted.history,
    proprSnapshot: snapshot,
  };
}

export async function loadAccountDataForTools(opts?: {
  source?: AccountSource;
  accountId?: string;
}): Promise<UnifiedAccountData> {
  const source = opts?.source ?? "auto";
  const accountId = opts?.accountId?.trim();

  if (source === "propr" || (source === "auto" && accountId)) {
    const propr = await fetchProprUnified(accountId);
    if (propr) return propr;
    if (source === "propr") {
      throw new Error("Chưa cấu hình Propr API key hoặc chưa có tài khoản Propr hoạt động.");
    }
  }

  const mt5Res = await getMt5DataForTools();
  if (source === "auto" && mt5Res.source === "cached") {
    const propr = await fetchProprUnified(accountId).catch(() => null);
    if (propr) return propr;
  }

  return {
    provider: "mt5",
    source: mt5Res.source,
    account: mt5Res.account,
    positions: mt5Res.positions || [],
    history: mt5Res.history || [],
  };
}
