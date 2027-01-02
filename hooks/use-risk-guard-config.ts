"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import {
  autoDetectPropFirm,
  DEFAULT_RISK_GUARD_CONFIG,
  RISK_GUARD_PRESETS,
  type RiskGuardConfig,
} from "@/lib/mt5/risk-calc";
import {
  fetchRiskGuardConfigFromServer,
  loadRiskGuardConfigFromStorage,
  RISK_GUARD_CONFIG_CHANGED_EVENT,
  RISK_GUARD_STORAGE_KEY,
  saveRiskGuardConfigToServerDetailed,
  saveRiskGuardConfigToStorage,
  type RiskGuardConfigChangedDetail,
} from "@/lib/mt5/risk-guard-storage";

export type DbSaveStatus = "idle" | "saving" | "saved" | "error";

export function useRiskGuardConfig(account?: Mt5AccountSummary | null) {
  const autoDet = useMemo(() => {
    if (!account) return { isAutoDetected: false, presetId: "goat_p2" as const, firm: "goat" as const };
    return autoDetectPropFirm(account);
  }, [account]);

  // Track if user manually overrode the preset
  const [isManualOverride, setIsManualOverride] = useState(false);
  const [dbStatus, setDbStatus] = useState<DbSaveStatus>("idle");
  const [dbError, setDbError] = useState<string | null>(null);
  const savedResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAttemptedConfigRef = useRef<RiskGuardConfig | null>(null);
  const saveSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (savedResetTimerRef.current) clearTimeout(savedResetTimerRef.current);
    };
  }, []);

  const [config, setConfig] = useState<RiskGuardConfig>(() => {
    if (autoDet.isAutoDetected) {
      const detected = RISK_GUARD_PRESETS[autoDet.presetId];
      if (detected) return detected;
    }
    return DEFAULT_RISK_GUARD_CONFIG;
  });

  useEffect(() => {
    const fromStorage = loadRiskGuardConfigFromStorage();
    if (fromStorage) {
      setConfig(fromStorage);
    }
  }, []);
  // 1. Fetch saved config from SQLite database when account login is available
  useEffect(() => {
    let isCancelled = false;
    async function syncFromServer() {
      if (!account?.login) return;
      try {
        const serverConfig = await fetchRiskGuardConfigFromServer(account.login);
        if (serverConfig && !isCancelled) {
          setConfig((prev) => ({
            ...prev,
            ...serverConfig,
          }));
          setIsManualOverride(true);
        }
      } catch (err) {
        console.warn("Failed to sync risk guard config from server:", err);
      }
    }

    syncFromServer();
    return () => {
      isCancelled = true;
    };
  }, [account?.login]);

  // 2. Auto-sync when account changes if not manually overridden
  useEffect(() => {
    if (!isManualOverride && autoDet.isAutoDetected) {
      const preset = RISK_GUARD_PRESETS[autoDet.presetId];
      if (preset && preset.preset !== config.preset) {
        setConfig((prev) => ({
          ...preset,
          activeAssetClass: prev.activeAssetClass || preset.activeAssetClass,
        }));
      }
    }
  }, [autoDet, isManualOverride, config.preset]);

  // 3. Listen to intra-tab custom events (Portfolio <-> Sidebar real-time sync)
  useEffect(() => {
    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<RiskGuardConfigChangedDetail>).detail;
      if (detail?.config) {
        const eventLogin = detail.login ? String(detail.login).trim() : null;
        const currentLogin = account?.login ? String(account.login).trim() : null;
        if (!eventLogin || !currentLogin || eventLogin === currentLogin) {
          setConfig(detail.config);
          setIsManualOverride(true);
        }
      }
    };

    window.addEventListener(RISK_GUARD_CONFIG_CHANGED_EVENT, handleCustomEvent);
    return () => {
      window.removeEventListener(RISK_GUARD_CONFIG_CHANGED_EVENT, handleCustomEvent);
    };
  }, [account?.login]);

  // 4. Listen to inter-tab storage changes
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === RISK_GUARD_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setConfig((prev) => ({
            ...DEFAULT_RISK_GUARD_CONFIG,
            ...prev,
            ...parsed,
          }));
          setIsManualOverride(true);
        } catch (err) {
          console.warn("Failed to parse storage event for risk guard config:", err);
        }
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Save config: update local state, dispatch storage + event, persist to server
  const saveConfig = useCallback(
    async (newConfig: RiskGuardConfig) => {
      setConfig(newConfig);
      setIsManualOverride(true);
      lastAttemptedConfigRef.current = newConfig;

      // Save to localStorage & dispatch custom event for immediate sync across components
      saveRiskGuardConfigToStorage(newConfig, account?.login);

      if (savedResetTimerRef.current) {
        clearTimeout(savedResetTimerRef.current);
        savedResetTimerRef.current = null;
      }
      const seq = ++saveSeqRef.current;
      setDbStatus("saving");
      setDbError(null);
      const result = await saveRiskGuardConfigToServerDetailed(newConfig, account?.login);
      if (seq !== saveSeqRef.current) {
        return result.ok;
      }
      if (result.ok) {
        setDbStatus("saved");
        setDbError(null);
        savedResetTimerRef.current = setTimeout(() => {
          setDbStatus((cur) => (cur === "saved" ? "idle" : cur));
        }, 3000);
      } else {
        setDbStatus("error");
        setDbError(result.error ?? "Save failed");
      }
      return result.ok;
    },
    [account?.login]
  );

  const retrySave = useCallback(() => {
    if (lastAttemptedConfigRef.current) {
      void saveConfig(lastAttemptedConfigRef.current);
    }
  }, [saveConfig]);

  const resetToAutoDetect = useCallback(() => {
    setIsManualOverride(false);
    if (autoDet.isAutoDetected) {
      const preset = RISK_GUARD_PRESETS[autoDet.presetId] || DEFAULT_RISK_GUARD_CONFIG;
      saveConfig(preset);
    }
  }, [autoDet, saveConfig]);

  return {
    config,
    setConfig,
    isManualOverride,
    setIsManualOverride,
    dbStatus,
    dbError,
    setDbStatus,
    saveConfig,
    retrySave,
    resetToAutoDetect,
  };
}
