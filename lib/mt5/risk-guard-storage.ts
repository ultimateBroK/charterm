import { DEFAULT_RISK_GUARD_CONFIG, type RiskGuardConfig } from "./risk-calc";
import { getMigratedLocalStorageItem, safeJsonParse } from "@/lib/common/storage";

export const RISK_GUARD_STORAGE_KEY = "charterm:risk-guard-config-v2";
const LEGACY_RISK_GUARD_STORAGE_KEY = "chat-lab:risk-guard-config-v2";
export const RISK_GUARD_CONFIG_CHANGED_EVENT = "charterm:risk-guard-config-changed";

export type RiskGuardConfigChangedDetail = {
  config: RiskGuardConfig;
  login?: string | number;
};

/**
 * Đọc cấu hình Risk Guard đã lưu trong localStorage.
 */
export function loadRiskGuardConfigFromStorage(): RiskGuardConfig | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  const saved = getMigratedLocalStorageItem(
    RISK_GUARD_STORAGE_KEY,
    LEGACY_RISK_GUARD_STORAGE_KEY,
  );
  if (!saved) return null;
  const parsed = safeJsonParse<Partial<RiskGuardConfig> | null>(saved, null);
  return parsed ? { ...DEFAULT_RISK_GUARD_CONFIG, ...parsed } : null;
}

/**
 * Lưu cấu hình Risk Guard vào localStorage và dispatch event cho các listener
 * (như Sidebar/ChallengeMeters, ContextRail, DeskShell) đồng bộ tức thì.
 */
export function saveRiskGuardConfigToStorage(
  config: RiskGuardConfig,
  login?: string | number
): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(RISK_GUARD_STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.warn("Failed to save risk guard config to storage:", err);
  }

  try {
    const detail: RiskGuardConfigChangedDetail = { config, login };
    window.dispatchEvent(
      new CustomEvent<RiskGuardConfigChangedDetail>(
        RISK_GUARD_CONFIG_CHANGED_EVENT,
        { detail }
      )
    );
  } catch (err) {
    console.warn("Failed to dispatch risk guard config event:", err);
  }
}

/**
 * Nạp cấu hình từ SQLite Database qua GET /api/mt5/risk-guard.
 */
export async function fetchRiskGuardConfigFromServer(
  login?: string | number
): Promise<RiskGuardConfig | null> {
  try {
    const cleanLogin = login ? String(login).trim() : "";
    const url = cleanLogin
      ? `/api/mt5/risk-guard?login=${encodeURIComponent(cleanLogin)}`
      : "/api/mt5/risk-guard";

    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.ok && data?.config) {
      return { ...DEFAULT_RISK_GUARD_CONFIG, ...data.config };
    }
  } catch (err) {
    console.warn("Failed to fetch risk guard config from server:", err);
  }
  return null;
}

export type RiskGuardServerSaveResult = {
  ok: boolean;
  error?: string;
};

/**
 * Lưu cấu hình vào SQLite Database qua POST /api/mt5/risk-guard (trả về chi tiết lỗi).
 */
export async function saveRiskGuardConfigToServerDetailed(
  config: RiskGuardConfig,
  login?: string | number
): Promise<RiskGuardServerSaveResult> {
  try {
    const res = await fetch("/api/mt5/risk-guard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: login ? String(login).trim() : undefined,
        ...config,
      }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        error: json?.error || `HTTP ${res.status}`,
      };
    }
    return { ok: true };
  } catch (err) {
    console.warn("Failed to save risk guard config to server:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/**
 * Lưu cấu hình vào SQLite Database qua POST /api/mt5/risk-guard.
 */
export async function saveRiskGuardConfigToServer(
  config: RiskGuardConfig,
  login?: string | number
): Promise<boolean> {
  const result = await saveRiskGuardConfigToServerDetailed(config, login);
  return result.ok;
}
