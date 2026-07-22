"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlaskConicalIcon,
  PlusIcon,
  DownloadIcon,
  UploadIcon,
  Trash2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  BotIcon,
  UserIcon,
  MoreHorizontalIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  type BacktestRecord,
  type BacktestStatus,
  calculateBacktestStats,
  clearAllBacktestRecords,
  createBacktestRecord,
  deleteBacktestRecord,
  getBacktestRecords,
  saveAllBacktestRecords,
  updateBacktestRecord,
  saveBacktestSettings,
} from "@/lib/desk/backtest";
import { autoTrackPendingSignals } from "@/lib/desk/auto-tracker";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { BacktestStatsView } from "./backtest-stats";
import { BacktestListView } from "./backtest-list";
import {
  BacktestDetailDialog,
  AddManualTradeDialog,
} from "./backtest-dialog";

export function BacktestPageComponent() {
  const { t } = useI18n();

  const [records, setRecords] = useState<BacktestRecord[]>([]);
  const [activeSourceTab, setActiveSourceTab] = useState<"ai_signal" | "manual">(
    "ai_signal",
  );
  const [selectedRecord, setSelectedRecord] = useState<BacktestRecord | null>(
    null,
  );
  const [isAddManualOpen, setIsAddManualOpen] = useState<boolean>(false);
  const [isAutoTracking, setIsAutoTracking] = useState<boolean>(false);

  // Popover menu state for header options
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Reload records from store
  const refreshRecords = useCallback(() => {
    setRecords(getBacktestRecords());
  }, []);

  useEffect(() => {
    refreshRecords();
  }, [refreshRecords]);

  // Filter records strictly by current tab
  const tabRecords = useMemo(() => {
    return records.filter((r) => r.source === activeSourceTab);
  }, [records, activeSourceTab]);

  // Compute live stats exclusively for current tab
  const stats = useMemo(() => {
    return calculateBacktestStats(tabRecords);
  }, [tabRecords]);

  // Auto-Track pending signals with Dukascopy price history
  const handleAutoTrack = useCallback(async () => {
    setIsAutoTracking(true);
    try {
      const res = await autoTrackPendingSignals(records);
      refreshRecords();
      if (res.updatedCount > 0) {
        alert(
          `Auto-Track complete: Updated ${res.updatedCount} trades (${res.wins} Wins, ${res.losses} Losses).`,
        );
      } else {
        alert("Auto-Track finished: No pending orders hit TP or SL yet.");
      }
    } catch (e) {
      console.error("Auto-tracking failed", e);
      alert("Failed to auto-track signals.");
    } finally {
      setIsAutoTracking(false);
    }
  }, [records, refreshRecords]);

  // Reset Demo Account
  const handleResetDemo = useCallback(() => {
    setIsMenuOpen(false);
    if (confirm("Reset $10,000 Demo Account balance?")) {
      saveBacktestSettings({ initialBalance: 10000 });
      refreshRecords();
    }
  }, [refreshRecords]);

  // Quick update status
  const handleUpdateStatus = useCallback(
    (id: string, status: BacktestStatus) => {
      updateBacktestRecord(id, { status });
      refreshRecords();
    },
    [refreshRecords],
  );

  // Save record changes from dialog
  const handleSavePatch = useCallback(
    (id: string, patch: Partial<BacktestRecord>) => {
      updateBacktestRecord(id, patch);
      refreshRecords();
    },
    [refreshRecords],
  );

  // Delete single record
  const handleDeleteRecord = useCallback(
    (id: string) => {
      deleteBacktestRecord(id);
      refreshRecords();
    },
    [refreshRecords],
  );

  // Add manual trade
  const handleAddManual = useCallback(
    (payload: Omit<BacktestRecord, "id" | "createdAt" | "updatedAt">) => {
      createBacktestRecord(payload);
      refreshRecords();
    },
    [refreshRecords],
  );

  // Clear all history
  const handleClearAll = useCallback(() => {
    setIsMenuOpen(false);
    if (confirm("Are you sure you want to delete all backtest history?")) {
      clearAllBacktestRecords();
      refreshRecords();
    }
  }, [refreshRecords]);

  // Export JSON
  const handleExportJSON = useCallback(() => {
    setIsMenuOpen(false);
    const json = JSON.stringify(records, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backtest-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [records]);

  // Import JSON
  const handleImportJSON = useCallback(() => {
    setIsMenuOpen(false);
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          saveAllBacktestRecords(parsed);
          refreshRecords();
          alert(`Successfully imported ${parsed.length} backtest records.`);
        } else {
          alert("Invalid backtest JSON format.");
        }
      } catch (err) {
        alert("Failed to import JSON file.");
      }
    };
    input.click();
  }, [refreshRecords]);

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-7xl mx-auto w-full">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/40 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
            <FlaskConicalIcon className="size-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
              {t.backtest.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t.backtest.description}
            </p>
          </div>
        </div>

        {/* HEADER ACTIONS - SINGLE CLEAN ROW */}
        <div className="flex items-center gap-2">
          {activeSourceTab === "manual" ? (
            <Button
              size="sm"
              onClick={() => setIsAddManualOpen(true)}
              className="h-9 text-xs font-semibold"
            >
              <PlusIcon className="size-4 mr-1" />
              {t.backtest.addManual}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleAutoTrack}
              disabled={isAutoTracking}
              className="h-9 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <RefreshCwIcon className={cn("size-3.5 mr-1.5", isAutoTracking && "animate-spin")} />
              <span>{isAutoTracking ? t.backtest.autoTracking : t.backtest.autoTrack}</span>
            </Button>
          )}

          {/* MORE OPTIONS MENU DROPDOWN */}
          <div className="relative" ref={menuRef}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              className="h-9 px-2.5 text-xs font-semibold"
              title={t.backtest.manageOptions}
            >
              <MoreHorizontalIcon className="size-4" />
              <span className="sr-only">{t.backtest.manageOptions}</span>
            </Button>

            {isMenuOpen ? (
              <div className="absolute right-0 top-11 z-50 min-w-[13rem] rounded-xl border border-border/80 bg-background p-1.5 shadow-xl animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={handleExportJSON}
                  disabled={records.length === 0}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  <DownloadIcon className="size-4 text-muted-foreground" />
                  <span>{t.backtest.exportJSON}</span>
                </button>

                <button
                  type="button"
                  onClick={handleImportJSON}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-muted"
                >
                  <UploadIcon className="size-4 text-muted-foreground" />
                  <span>{t.backtest.importJSON}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-muted"
                >
                  <RotateCcwIcon className="size-4 text-muted-foreground" />
                  <span>{t.backtest.resetDemo}</span>
                </button>

                {records.length > 0 ? (
                  <>
                    <div className="my-1 border-t border-border/40" />
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      <Trash2Icon className="size-4 text-destructive" />
                      <span>{t.backtest.clearAll}</span>
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* 2 MAIN SEPARATE TABS HEADER (AI SIGNAL VS MANUAL) */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border/60 bg-muted/30 p-1.5 shadow-inner">
        <button
          type="button"
          onClick={() => setActiveSourceTab("ai_signal")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-all",
            activeSourceTab === "ai_signal"
              ? "bg-background text-primary shadow-md ring-1 ring-primary/20"
              : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
          )}
        >
          <BotIcon className="size-4" />
          <span>{t.backtest.tabAi}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSourceTab("manual")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-all",
            activeSourceTab === "manual"
              ? "bg-background text-foreground shadow-md ring-1 ring-border"
              : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
          )}
        >
          <UserIcon className="size-4" />
          <span>{t.backtest.tabManual}</span>
        </button>
      </div>

      {/* STATS OVERVIEW FOR ACTIVE TAB */}
      <BacktestStatsView stats={stats} />

      {/* TRADE HISTORY LIST FOR ACTIVE TAB */}
      <BacktestListView
        records={tabRecords}
        activeSourceTab={activeSourceTab}
        onUpdateStatus={handleUpdateStatus}
        onSelectRecord={(r) => setSelectedRecord(r)}
        onDeleteRecord={handleDeleteRecord}
        onAutoTrack={handleAutoTrack}
        isAutoTracking={isAutoTracking}
      />

      {/* EDIT DETAIL DIALOG */}
      <BacktestDetailDialog
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onSave={handleSavePatch}
        onDelete={handleDeleteRecord}
      />

      {/* ADD MANUAL DIALOG */}
      <AddManualTradeDialog
        isOpen={isAddManualOpen}
        onClose={() => setIsAddManualOpen(false)}
        onAdd={handleAddManual}
      />
    </div>
  );
}
