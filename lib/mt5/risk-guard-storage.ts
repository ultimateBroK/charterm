import { DEFAULT_RISK_GUARD_CONFIG, type RiskGuardConfig } from "./risk-calc";

export const RISK_GUARD_STORAGE_KEY = "chat-lab:risk-guard-config-v2";
export const RISK_GUARD_CONFIG_CHANGED_EVENT = "chat-lab:risk-guard-config-changed";

export type RiskGuardConfigChangedDetail = {
  config: RiskGuardConfig;
  login?: string | number;
};

/**
 * Đọc cấu hình Risk Guard đã lưu trong localStorage.
 */
export function loadRiskGuardConfigFromStorage(): RiskGuardConfig | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const saved = localStorage.getItem(RISK_GUARD_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...DEFAULT_RISK_GUARD_CONFIG, ...parsed };
    }
  } catch (err) {
    console.warn("Failed to load risk guard config from storage:", err);
  }
  return null;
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

/**
 * Lưu cấu hình vào SQLite Database qua POST /api/mt5/risk-guard.
 */
export async function saveRiskGuardConfigToServer(
  config: RiskGuardConfig,
  login?: string | number
): Promise<boolean> {
  try {
    const res = await fetch("/api/mt5/risk-guard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: login ? String(login).trim() : undefined,
        ...config,
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("Failed to save risk guard config to server:", err);
    return false;
  }
}
