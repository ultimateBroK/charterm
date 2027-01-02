"use client";

import { selectRiskModel, selectRiskPhase } from "@charterm/risk";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRiskGuardConfig } from "@/hooks/use-risk-guard-config";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  calculateRiskGuard,
  autoDetectPropFirm,
  PROP_FIRM_MODELS,
  type RiskGuardConfig,
  type RiskPhaseId,
  type RiskAssetCategory,
} from "@/lib/mt5/risk-calc";

export function useRiskGuardEditor(
  account: Mt5AccountSummary,
  history: Mt5HistoryTrade[],
  positions: Mt5Position[],
  overrideConfig: RiskGuardConfig | null,
  isVi: boolean,
) {
  // Auto-detect prop firm and phase from account server & broker
  const autoDet = useMemo(() => autoDetectPropFirm(account), [account]);

  const {
    config: storedConfig,
    dbStatus,
    dbError,
    saveConfig,
    retrySave,
    resetToAutoDetect,
  } = useRiskGuardConfig(account);
  const [overridePreview, setOverridePreview] = useState<RiskGuardConfig | null>(null);
  useEffect(() => {
    setOverridePreview(null);
  }, [account.login, overrideConfig?.presetName, overrideConfig?.firm]);
  const config = overridePreview ?? overrideConfig ?? storedConfig;

  const [isTargetPopoverOpen, setIsTargetPopoverOpen] = useState(false);
  const [customTargetAmountInput, setCustomTargetAmountInput] = useState<string>("");
  const [customTargetPercentInput, setCustomTargetPercentInput] = useState<string>("");

  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [tempConfig, setTempConfig] = useState<RiskGuardConfig>(config);
  const configSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingConfigDraftRef = useRef<RiskGuardConfig | null>(null);
  const targetSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTargetDraftRef = useRef<{ amt?: number; pct?: number } | null>(null);

  const autoSaveConfig = useCallback(
    async (newConfig: RiskGuardConfig) => {
      if (overrideConfig) {
        setOverridePreview(newConfig);
      }
      await saveConfig(newConfig);
    },
    [overrideConfig, saveConfig],
  );

  const flushPendingConfigSave = useCallback(() => {
    if (configSaveTimerRef.current) {
      clearTimeout(configSaveTimerRef.current);
      configSaveTimerRef.current = null;
    }
    if (pendingConfigDraftRef.current) {
      const pending = pendingConfigDraftRef.current;
      pendingConfigDraftRef.current = null;
      void autoSaveConfig(pending);
    }
  }, [autoSaveConfig]);

  const updateTempConfigAndAutoSave = useCallback(
    (nextConfig: RiskGuardConfig, immediate = false) => {
      setTempConfig(nextConfig);
      if (immediate) {
        if (configSaveTimerRef.current) {
          clearTimeout(configSaveTimerRef.current);
          configSaveTimerRef.current = null;
        }
        pendingConfigDraftRef.current = null;
        void autoSaveConfig(nextConfig);
        return;
      }
      pendingConfigDraftRef.current = nextConfig;
      if (configSaveTimerRef.current) {
        clearTimeout(configSaveTimerRef.current);
      }
      configSaveTimerRef.current = setTimeout(() => {
        configSaveTimerRef.current = null;
        const pending = pendingConfigDraftRef.current;
        pendingConfigDraftRef.current = null;
        if (pending) {
          void autoSaveConfig(pending);
        }
      }, 350);
    },
    [autoSaveConfig],
  );

  const flushPendingTargetSave = useCallback(() => {
    if (targetSaveTimerRef.current) {
      clearTimeout(targetSaveTimerRef.current);
      targetSaveTimerRef.current = null;
    }
    if (pendingTargetDraftRef.current) {
      const { amt, pct } = pendingTargetDraftRef.current;
      pendingTargetDraftRef.current = null;
      const updated: RiskGuardConfig = {
        ...config,
        customProfitTargetAmount: amt !== undefined && amt > 0 ? amt : null,
        customProfitTargetPercent: pct !== undefined && pct > 0 ? pct : null,
      };
      void autoSaveConfig(updated);
    }
  }, [autoSaveConfig, config]);

  const scheduleCustomTargetAutoSave = useCallback(
    (amtVal?: number, pctVal?: number) => {
      pendingTargetDraftRef.current = { amt: amtVal, pct: pctVal };
      if (targetSaveTimerRef.current) {
        clearTimeout(targetSaveTimerRef.current);
      }
      targetSaveTimerRef.current = setTimeout(() => {
        targetSaveTimerRef.current = null;
        const pending = pendingTargetDraftRef.current;
        pendingTargetDraftRef.current = null;
        if (pending) {
          const updated: RiskGuardConfig = {
            ...config,
            customProfitTargetAmount:
              pending.amt !== undefined && pending.amt > 0 ? pending.amt : null,
            customProfitTargetPercent:
              pending.pct !== undefined && pending.pct > 0 ? pending.pct : null,
          };
          void autoSaveConfig(updated);
        }
      }, 350);
    },
    [autoSaveConfig, config],
  );

  useEffect(() => {
    return () => {
      if (configSaveTimerRef.current) clearTimeout(configSaveTimerRef.current);
      if (targetSaveTimerRef.current) clearTimeout(targetSaveTimerRef.current);
    };
  }, []);

  // Sync inputs when target popover opens
  useEffect(() => {
    if (isTargetPopoverOpen) {
      if (config.customProfitTargetAmount != null && config.customProfitTargetAmount > 0) {
        setCustomTargetAmountInput(String(config.customProfitTargetAmount));
      } else {
        const initialCap = (account.initialBalance && account.initialBalance > 0) ? account.initialBalance : (account.balance || 10000);
        const amt = initialCap * (config.profitTargetPercent / 100);
        setCustomTargetAmountInput(String(Math.round(amt)));
      }

      if (config.customProfitTargetPercent != null && config.customProfitTargetPercent > 0) {
        setCustomTargetPercentInput(String(config.customProfitTargetPercent));
      } else {
        setCustomTargetPercentInput(String(config.profitTargetPercent));
      }
    }
  }, [isTargetPopoverOpen, config, account.initialBalance, account.balance]);

  const handleSaveConfig = async (newConfig: RiskGuardConfig) => {
    await autoSaveConfig(newConfig);
    setIsConfigOpen(false);
  };

  const handleResetCustomTarget = async () => {
    if (targetSaveTimerRef.current) {
      clearTimeout(targetSaveTimerRef.current);
      targetSaveTimerRef.current = null;
    }
    pendingTargetDraftRef.current = null;
    const updated: RiskGuardConfig = {
      ...config,
      customProfitTargetAmount: null,
      customProfitTargetPercent: null,
    };
    await handleSaveConfig(updated);
    setIsTargetPopoverOpen(false);
  };

  const handleSelectModel = (modelId: string) => {
    const model = PROP_FIRM_MODELS[modelId];
    if (!model) return;

    handleSaveConfig(selectRiskModel(config, model));
  };

  const handleSelectPhase = (phase: RiskPhaseId) => {
    handleSaveConfig(selectRiskPhase(config, phase));
  };

  const handleSelectAssetClass = (asset: RiskAssetCategory) => {
    const updated: RiskGuardConfig = {
      ...config,
      activeAssetClass: asset,
    };
    handleSaveConfig(updated);
  };

  const handleResetToAutoDetect = () => {
    setOverridePreview(null);
    resetToAutoDetect();
  };

  // Calculate metrics
  const risk = useMemo(
    () => calculateRiskGuard(account, history, positions, config, isVi ? "vi" : "en"),
    [account, history, positions, config, isVi]
  );

  useEffect(() => {
    setTempConfig({ ...config, oneRAmount: risk.config.oneRAmount });
  }, [config, risk.config.oneRAmount, isConfigOpen]);
  const [resetTicker, setResetTicker] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setResetTicker((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const liveCountdown = useMemo(() => {
    if (!risk?.resetInfo?.nextResetTime) return risk?.resetInfo?.countdownFormatted || "";
    const nextMs = new Date(risk.resetInfo.nextResetTime).getTime();
    const diffMs = Math.max(0, nextMs - Date.now());
    const totalMinutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
  }, [risk?.resetInfo?.nextResetTime, risk?.resetInfo?.countdownFormatted, resetTicker]);

  return {
    autoDet,
    config,
    flushPendingConfigSave,
    updateTempConfigAndAutoSave,
    flushPendingTargetSave,
    scheduleCustomTargetAutoSave,
    handleResetCustomTarget,
    handleSelectModel,
    handleSelectPhase,
    handleSelectAssetClass,
    handleResetToAutoDetect,
    risk,
    liveCountdown,
    overridePreview,
    isTargetPopoverOpen,
    setIsTargetPopoverOpen,
    customTargetAmountInput,
    setCustomTargetAmountInput,
    customTargetPercentInput,
    setCustomTargetPercentInput,
    isConfigOpen,
    setIsConfigOpen,
    tempConfig,
    dbStatus,
    dbError,
    retrySave,
  };
}
