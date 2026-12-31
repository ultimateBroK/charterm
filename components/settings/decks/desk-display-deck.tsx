"use client";

import { isMt5Enabled, syncMt5ForTrackingMode } from "@/lib/mt5/enabled";
import { PROPR_CONFIG_CHANGED } from "@/lib/propr/account-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  MoonIcon,
  RefreshCwIcon,
  SunIcon,
} from "lucide-react";
import { deskToast } from "@/lib/ui/toaster";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { ChoiceCards } from "@/components/panelui/choice-cards";
import {
  formatBrokerDelta,
  formatFeedAge,
  formatFeedBasisLabel,
  formatShortFeedLabel,
  useDataQualitySnapshot,
} from "@/lib/desk/data-quality-store";
import { DualClock } from "@/components/desk/dual-clock";
import { InstallAppSection } from "@/components/install-prompt";
import { ProprConfigSection } from "@/components/propr/propr-config-dialog";
import { useTheme } from "@/components/theme-provider";
import { TOOLS } from "@/lib/ai/prompts/constants";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { LOCALES, LOCALE_LABEL, useI18n, type Locale } from "@/lib/i18n";
import {
  COLOR_PALETTES,
  COLOR_PALETTE_IDS,
  DEFAULT_TRACKING_ACCOUNT,
  DISPLAY_TIMEZONES,
  DISPLAY_TIMEZONE_IDS,
  UI_TEXT_SCALE_CONFIG,
  normalizeColorPalette,
  normalizeDisplayTimezone,
  normalizeUiTextScale,
  persistDataSourceToServer,
  sanitizeTrackingAccountPreference,
  type ColorPaletteId,
  type DisplayTimezoneId,
  type LabSettings,
  type TrackingAccountPreference,
  type UiTextScale,
} from "@/lib/lab-settings";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import { resolveProprLocalizedText } from "@/lib/propr/metrics";
import type {
  ProprAccountSummary,
  ProprConfigStatus,
  ProprEnvironment,
  ProprPortfolioSnapshot,
} from "@/lib/propr/types";
import { cn } from "@/lib/utils";
import { SETTINGS_OPTION, SETTINGS_SECTION, SETTINGS_WELL } from "../settings-styles";
import { FROSTED_PANEL_CHIP } from "@/components/panelui/frosted-surface";

const FEED_STATUS_LABELS = {
  LIVE: ["Trực tiếp", "Live"],
  MARKET_CLOSED: ["Thị trường đóng cửa", "Market closed"],
  DELAYED: ["Chậm", "Delayed"],
  FALLBACK: ["Nguồn dự phòng", "Fallback"],
  STALE: ["Dữ liệu cũ", "Stale"],
  DISCONNECTED: ["Mất kết nối", "Disconnected"],
  REPLAY: ["Phát lại", "Replay"],
} as const;

const ALL_TOOL_IDS = Object.values(TOOLS);

export type DeskDisplayDeckProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  highlightedSection: string | null;
};

type DiscoveredAccountsState = {
  loading: boolean;
  mt5Connected: boolean;
  mt5Account: Mt5AccountSummary | null;
  proprConfigured: boolean;
  proprConfigStatus: ProprConfigStatus | null;
  proprAccounts: ProprAccountSummary[];
};

export function DeskDisplayDeck({
  settings,
  onChange,
  highlightedSection,
}: DeskDisplayDeckProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [savingSource, setSavingSource] = useState(false);
  const dataQuality = useDataQualitySnapshot();
  const [discovered, setDiscovered] = useState<DiscoveredAccountsState>({
    loading: true,
    mt5Connected: false,
    mt5Account: null,
    proprConfigured: false,
    proprConfigStatus: null,
    proprAccounts: [],
  });
  const lastThemePointerEventRef = useRef<React.MouseEvent | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
  }, []);

  const refreshAccounts = useCallback(async () => {
    setDiscovered((prev) => ({ ...prev, loading: true }));
    try {
      const [mt5Res, proprAccRes, proprCfgRes] = await Promise.allSettled([
        isMt5Enabled() ? fetch("/api/mt5/account?includeHistory=0").then((r) => (r.ok ? r.json() : null)) : null,
        fetch("/api/propr/account").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/propr/config").then((r) => (r.ok ? r.json() : null)),
      ]);

      const mt5Json = mt5Res.status === "fulfilled" ? mt5Res.value : null;
      const mt5IsLive = Boolean(
        mt5Json?.connected &&
          mt5Json?.account &&
          (mt5Json.source === "mt5-mcp" || mt5Json.source === "live"),
      );

      const proprAccJson =
        proprAccRes.status === "fulfilled"
          ? (proprAccRes.value as (ProprPortfolioSnapshot & { ok?: boolean }) | null)
          : null;
      const proprCfgJson =
        proprCfgRes.status === "fulfilled"
          ? (proprCfgRes.value as (ProprConfigStatus & { ok?: boolean }) | null)
          : null;

      setDiscovered({
        loading: false,
        mt5Connected: mt5IsLive,
        mt5Account: mt5IsLive ? (mt5Json.account as Mt5AccountSummary) : null,
        proprConfigured: Boolean(proprAccJson?.configured ?? proprCfgJson?.configured),
        proprConfigStatus: proprCfgJson?.ok ? proprCfgJson : null,
        proprAccounts: Array.isArray(proprAccJson?.accounts) ? proprAccJson.accounts : [],
      });
    } catch {
      setDiscovered((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    void refreshAccounts();
  }, [refreshAccounts]);

  const currentTheme = mounted ? resolvedTheme : "dark";
  const activeColorPalette = normalizeColorPalette(settings.colorPalette);
  const activeTextScale = normalizeUiTextScale(settings.textScale);
  const trackingAccount = sanitizeTrackingAccountPreference(
    settings.trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
  );

  const handleSelectDataSource = async (nextSource: ForexDataSource) => {
    if (settings.dataSource === nextSource) return;
    onChange({ ...settings, dataSource: nextSource });
    setSavingSource(true);
    try {
      await persistDataSourceToServer(nextSource);
    } catch (err) {
      deskToast.error(
        err instanceof Error
          ? err.message
          : isVi
            ? "Không thể lưu nguồn giá lên server."
            : "Failed to persist price feed to server.",
      );
    } finally {
      setSavingSource(false);
    }
  };

  const handleSelectTrackingAccount = (next: TrackingAccountPreference) => {
    const sanitized = sanitizeTrackingAccountPreference(next);
    onChange({
      ...settings,
      trackingAccount: sanitized,
    });
    void syncMt5ForTrackingMode(sanitized.mode);
  };

  const handleSaveProprConfig = async (input: {
    apiKey: string;
    builderCode?: string;
    env?: ProprEnvironment;
    testConnection?: boolean;
  }) => {
    const res = await fetch("/api/propr/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || "Failed to save Propr config");
    }
    window.dispatchEvent(new Event(PROPR_CONFIG_CHANGED));
    await refreshAccounts();
    return json;
  };

  const feedOptions: ReadonlyArray<{
    id: ForexDataSource;
    title: string;
    descVi: string;
    descEn: string;
  }> = [
    {
      id: "propr",
      title: "Propr Live (Hyperliquid)",
      descVi: "Dùng giá Hyperliquid. Chuyển sang Gate nếu không có mã.",
      descEn: "Hyperliquid prices with Gate as a fallback for unlisted symbols.",
    },
    {
      id: "gate",
      title: "Gate TradFi WS",
      descVi: "Ngoại hối, kim loại, chỉ số và hàng hóa qua WebSocket.",
      descEn: "Forex, metals, indices and commodities via WebSocket.",
    },
    {
      id: "mt5",
      title: "MetaTrader 5",
      descVi: "Lấy nến từ MT5 trên máy này.",
      descEn: "Candles from your local MT5 terminal.",
    },
  ];

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* 1. Price Data Source Selector */}
      <section
        data-setting-section="desk-datasource"
        className={cn(
          "space-y-3",
          SETTINGS_SECTION,
          highlightedSection === "desk-datasource" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              {isVi ? "Nguồn giá" : "Price source"}
            </h3>
          </div>
          {savingSource && <Spinner size="sm" aria-label={isVi ? "Đang lưu" : "Saving"} />}
        </div>
        <div>
          <div
            role="radiogroup"
            aria-label={isVi ? "Chọn nguồn dữ liệu giá" : "Select price data source"}
            className="grid grid-cols-1 @xl:grid-cols-3 gap-2"
          >
            {feedOptions.map((opt) => {
              const active = settings.dataSource === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => void handleSelectDataSource(opt.id)}
                  className={cn(
                    "flex flex-col items-stretch justify-start gap-1.5 p-3 text-left cursor-pointer touch-manipulation outline-none",
                    SETTINGS_OPTION,
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-foreground">{opt.title}</span>
                    {active && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
                  </div>
                  <p className="text-caption text-muted-foreground leading-snug">
                    {isVi ? opt.descVi : opt.descEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Feed Status & Diagnostics (recessed instrument well) */}
        <div className={cn("p-3 sm:px-3.5", SETTINGS_WELL)}>
          {dataQuality ? (() => {
            const isFeedLive = dataQuality.status === "LIVE";
            const isFeedWarn =
              dataQuality.status === "DELAYED" || dataQuality.status === "FALLBACK";
            const isFeedBad =
              dataQuality.status === "STALE" || dataQuality.status === "DISCONNECTED";
            const deltaText = formatBrokerDelta(
              dataQuality.chartPrice,
              dataQuality.brokerPrice,
              dataQuality.decimals,
            );
            const ageText = formatFeedAge(dataQuality.ageMs);
            const basisText = isVi
              ? { vendor_ts: "nguồn giá", server_rx: "máy chủ", none: "chưa có tick" }[dataQuality.ageBasis]
              : formatFeedBasisLabel(dataQuality.ageBasis);
            const shortSource = formatShortFeedLabel(dataQuality.feedSource);
            const isComplete = dataQuality.barCount >= dataQuality.expectedMinBars;
            return (
              <div className="space-y-2.5">
                <div
                  data-slot="settings-data-quality-status"
                  data-symbol={dataQuality.symbol}
                  data-status={dataQuality.status}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1"
                >
                  <span className={cn(
                    "flex items-center gap-1.5 text-xs font-medium",
                    isFeedLive ? "text-bull" : isFeedWarn ? "text-warn" : isFeedBad ? "text-bear" : "text-muted-foreground",
                  )}>
                    <span aria-hidden className="size-1.5 rounded-full bg-current" />
                    {FEED_STATUS_LABELS[dataQuality.status][isVi ? 0 : 1]}
                  </span>
                  <span className="font-mono text-caption text-foreground">{shortSource} / {dataQuality.symbol}</span>
                </div>
                <div className="grid grid-cols-2 @md:grid-cols-4 gap-y-2.5 gap-x-3 @md:gap-x-0 @md:divide-x @md:divide-border-subtle text-caption font-mono tabular-nums">
                <div className="@md:pr-3">
                  <div className="font-sans text-micro text-muted-foreground">
                    {isVi ? "Chênh broker (Δ)" : "Broker Δ (vs MT5)"}
                  </div>
                  <div className="font-semibold text-foreground">
                    {deltaText ?? "—"}
                  </div>
                </div>
                <div className="@md:px-3">
                  <div className="font-sans text-micro text-muted-foreground">
                    {isVi ? "Độ trễ tick" : "Tick age"}
                  </div>
                  <div className="text-foreground">
                    {ageText}{" "}
                    <span className="font-sans text-micro text-muted-foreground">
                      ({basisText})
                    </span>
                  </div>
                </div>
                <div className="@md:px-3">
                  <div className="font-sans text-micro text-muted-foreground">
                    {isVi ? "Trễ UI" : "UI lag"}
                  </div>
                  <div className="text-foreground">
                    {dataQuality.uiRxLagMs !== null && Number.isFinite(dataQuality.uiRxLagMs)
                      ? `${Math.max(0, Math.round(dataQuality.uiRxLagMs))}ms`
                      : "—"}
                  </div>
                </div>
                <div className="@md:pl-3">
                  <div className="font-sans text-micro text-muted-foreground">
                    {isVi ? "Lịch sử nến" : "Candles"}
                  </div>
                  <div className={isComplete ? "text-foreground" : "text-warn"}>
                    {isComplete ? (isVi ? "Đủ" : "Complete") : isVi ? "Thiếu" : "Partial"}{" "}
                    {dataQuality.barCount}
                  </div>
                </div>
                </div>
              </div>
            );
          })() : (
            <p className="text-micro text-muted-foreground">
              {isVi
                ? "Mở trang Terminal để xem độ chênh giá (Δ) và độ trễ feed trực tiếp."
                : "Open Terminal to inspect live broker price delta (Δ) and feed latency."}
            </p>
          )}
        </div>
      </section>

      {/* 2. Tracked Live Account Selector (Auto / MT5 / Propr Live accounts) */}
      <section
        data-setting-section="desk-account"
        className={cn(
          "space-y-3",
          SETTINGS_SECTION,
          highlightedSection === "desk-account" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              {isVi ? "Tài khoản theo dõi" : "Tracked account"}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={isVi ? "Quét lại tài khoản" : "Refresh accounts"}
              disabled={discovered.loading}
              onClick={() => void refreshAccounts()}
              title={isVi ? "Quét lại tài khoản MT5 & Propr" : "Rescan MT5 & Propr accounts"}
            >
              {discovered.loading ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="size-3" />
              ) : (
                <RefreshCwIcon className="size-3" />
              )}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <div
            role="radiogroup"
            aria-label={isVi ? "Chọn tài khoản theo dõi" : "Select tracked account"}
            className="grid grid-cols-1 @md:grid-cols-2 gap-2"
          >
            {/* Option A: Auto (MT5 Priority -> Propr Fallback) */}
            <button
              type="button"
              role="radio"
              aria-checked={trackingAccount.mode === "auto"}
              onClick={() => handleSelectTrackingAccount({ mode: "auto", proprAccountId: trackingAccount.proprAccountId })}
              className={cn(
                "flex items-start justify-between gap-2 p-3 text-left cursor-pointer touch-manipulation outline-none",
                SETTINGS_OPTION,
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    {isVi ? "Tự động" : "Automatic"}
                  </span>
                </div>
                <p className="text-caption text-muted-foreground leading-snug">
                  {isVi
                    ? "Dùng MT5 khi có kết nối, nếu mất kết nối thì dùng Propr."
                    : "Use MT5 when connected, otherwise use Propr."}
                </p>
              </div>
              {trackingAccount.mode === "auto" && (
                <CheckIcon className="size-3.5 shrink-0 mt-0.5 text-primary" />
              )}
            </button>

            {/* Option B: Pin MetaTrader 5 */}
            <button
              type="button"
              role="radio"
              aria-checked={trackingAccount.mode === "mt5"}
              onClick={() => handleSelectTrackingAccount({ mode: "mt5", proprAccountId: trackingAccount.proprAccountId })}
              className={cn(
                "flex items-start justify-between gap-2 p-3 text-left cursor-pointer touch-manipulation outline-none",
                SETTINGS_OPTION,
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">MetaTrader 5</span>
                  <Badge
                    variant={discovered.mt5Connected ? "success" : "secondary"}
                    size="sm"
                    dot={discovered.mt5Connected}
                    className="font-mono text-micro"
                  >
                    {discovered.mt5Connected ? (isVi ? "Đã kết nối" : "Online") : (isVi ? "Ngoại tuyến" : "Offline")}
                  </Badge>
                </div>
                <p className="text-caption text-muted-foreground [overflow-wrap:anywhere]">
                  {discovered.mt5Account
                    ? `#${discovered.mt5Account.login}, $${discovered.mt5Account.balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, ${discovered.mt5Account.broker}`
                    : isVi
                      ? "Chưa kết nối MT5 trên máy này"
                      : "No local MT5 connection"}
                </p>
              </div>
              {trackingAccount.mode === "mt5" && (
                <CheckIcon className="size-3.5 shrink-0 mt-0.5 text-primary" />
              )}
            </button>

            {/* Option C+: Each discovered Propr Live account */}
            {discovered.proprAccounts.map((acc) => {
              const isSelected =
                trackingAccount.mode === "propr" &&
                (trackingAccount.proprAccountId === acc.accountId ||
                  (!trackingAccount.proprAccountId &&
                    acc.accountId === discovered.proprAccounts[0]?.accountId));
              const isFunded = acc.kind !== "challenge";
              const safeLabel = resolveProprLocalizedText(acc.label, "Propr");
              const safePhase = resolveProprLocalizedText(acc.phaseName);
              const safeCurrency = resolveProprLocalizedText(acc.currency, "USDC");
              return (
                <button
                  key={acc.accountId}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() =>
                    handleSelectTrackingAccount({
                      mode: "propr",
                      proprAccountId: acc.accountId,
                    })
                  }
                  className={cn(
                    "flex items-start justify-between gap-2 p-3 text-left cursor-pointer touch-manipulation outline-none",
                    SETTINGS_OPTION,
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-foreground [overflow-wrap:anywhere]">
                        Propr: {safeLabel}
                        {safePhase ? ` (${safePhase})` : ""}
                      </span>
                      <Badge
                        variant={isFunded ? "success" : "info"}
                        size="sm"
                        dot
                        className="font-mono text-micro"
                      >
                        {isFunded ? "Funded" : "Challenge"}
                      </Badge>
                    </div>
                    <p className="font-mono text-micro text-muted-foreground [overflow-wrap:anywhere]">
                      ${acc.balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {safeCurrency} · DD {acc.maxDailyLossPercent}%/{acc.maxDrawdownPercent}% ({acc.drawdownType})
                    </p>
                  </div>
                  {isSelected && <CheckIcon className="size-3.5 shrink-0 mt-0.5 text-primary" />}
                </button>
              );
            })}
          </div>

          {!discovered.loading && discovered.proprConfigured && discovered.proprAccounts.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {isVi ? "Không có tài khoản Propr Challenge hoặc Funded đang hoạt động." : "No active Propr Challenge or Funded accounts."}
            </p>
          )}
          <div className="border-t border-border-subtle pt-3 mt-1">
            <ProprConfigSection
              configStatus={discovered.proprConfigStatus}
              onSave={handleSaveProprConfig}
            />
          </div>
        </div>
      </section>

      {/* 3. Color Palette Template ChoiceCards */}
      <section
        data-setting-section="desk-appearance"
        className={cn(
          "space-y-3",
          SETTINGS_SECTION,
          highlightedSection === "desk-appearance" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">{t.settings.appearance}</h3>
          <div
            role="group"
            aria-label={isVi ? "Chế độ nền Sáng / Tối" : "Light / Dark base mode"}
            className="inline-flex items-center gap-0.5 rounded-full border border-border/70 bg-muted/45 p-0.5 dark:bg-black dark:border-white/[0.12]"
          >
            {(["dark", "light"] as const).map((mode) => {
              const active = currentTheme === mode;
              const Icon = mode === "dark" ? MoonIcon : SunIcon;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={(event) => setTheme(mode, { event })}
                  className={cn(
                    "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-micro font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    active
                      ? "bg-(--tab-active-bg) text-(--tab-active-fg) ring-1 ring-inset ring-(--tab-active-ring)"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3" aria-hidden="true" />
                  <span>{mode === "dark" ? (isVi ? "Tối" : "Dark") : isVi ? "Sáng" : "Light"}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <ChoiceCards
            columns={2}
            aspect="5 / 1"
            value={activeColorPalette}
            onValueChange={(next) => {
              if (COLOR_PALETTE_IDS.includes(next as ColorPaletteId)) {
                const nextPalette = next as ColorPaletteId;
                onChange({ ...settings, colorPalette: nextPalette });
                if (currentTheme !== "dark") {
                  setTheme("dark", { event: lastThemePointerEventRef.current });
                }
              }
            }}
            aria-label={isVi ? "Chọn bảng màu giao diện" : "Select color template"}
          >
            {COLOR_PALETTE_IDS.map((paletteId) => {
              const meta = COLOR_PALETTES[paletteId];
              const swatch = currentTheme === "light" ? meta.light : meta.dark;
              const isSelected = activeColorPalette === paletteId;
              return (
                <ChoiceCards.Item
                  key={paletteId}
                  value={paletteId}
                  className={cn(
                    "rounded-xl border shadow-none dark:shadow-none data-checked:outline-none p-2 transition-[border-color,background-color,box-shadow] duration-150",
                    isSelected
                      ? "border-primary/60 bg-primary/[0.07] dark:bg-primary/[0.09] dark:shadow-(--active-edge-glow)"
                      : "border-border-subtle bg-card/45 hover:border-border dark:bg-foreground/[0.02] dark:hover:bg-foreground/[0.05]",
                  )}
                  onClick={(event) => {
                    lastThemePointerEventRef.current = event;
                  }}
                >
                  <ChoiceCards.Media
                    className="h-16 rounded-lg ring-1 ring-inset ring-border group-data-checked/choice:[&>*]:scale-100 [&>*]:transition-none"
                    style={{ backgroundColor: swatch.background }}
                  >
                    <svg aria-hidden="true" viewBox="0 0 216 56" preserveAspectRatio="none" className="size-full">
                      {[14, 28, 42].map((y) => (
                        <path key={y} d={`M0 ${y}h216`} stroke={currentTheme === "light" ? "black" : "white"} opacity=".09" />
                      ))}
                      {/* Soft amber key level line */}
                      <path d="M0 24h216" stroke={swatch.amber} strokeDasharray="4 3" strokeWidth="1.2" opacity=".8" />
                      {[40, 33, 37, 28, 31, 36, 26, 19, 23, 17, 20, 28, 24, 18, 12, 16, 10].map((close, i, bars) => {
                        const open = bars[i - 1] ?? 34;
                        const top = Math.min(open, close);
                        const height = Math.max(2, Math.abs(close - open));
                        const color = close < open ? swatch.bull : swatch.bear;
                        return (
                          <g key={i} transform={`translate(${10 + i * 11}, ${top})`}>
                            <path d={`M0 -4V${height + 4}`} stroke={color} />
                            <rect x="-3" width="6" height={height} fill={color} />
                          </g>
                        );
                      })}
                    </svg>
                  </ChoiceCards.Media>
                  <ChoiceCards.Label className="mt-1.5 flex items-center justify-between gap-2 whitespace-normal text-caption font-medium leading-snug">
                    <span>{isVi ? meta.labelVi : meta.labelEn}</span>
                    {meta.isDefault && (
                      <Badge variant="secondary" size="sm" className="h-4 px-1.5 text-micro">
                        {isVi ? "Mặc định" : "Default"}
                      </Badge>
                    )}
                  </ChoiceCards.Label>
                  <p className="mt-0.5 text-micro text-muted-foreground leading-snug">
                    {isVi ? meta.descVi : meta.descEn}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5" aria-hidden="true">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: swatch.bull }} />
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: swatch.bear }} />
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: swatch.amber }} />
                    <span className="size-2.5 rounded-full ring-1 ring-border" style={{ backgroundColor: swatch.text }} />
                  </div>
                </ChoiceCards.Item>
              );
            })}
          </ChoiceCards>
        </div>
      </section>

      {/* 3b. Global UI & Chart Text Scale */}
      <section
        data-setting-section="desk-text-scale"
        className={cn(
          "space-y-3",
          SETTINGS_SECTION,
          highlightedSection === "desk-text-scale" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {isVi ? "Cỡ chữ" : "Text size"}
        </h3>

        <div
          role="radiogroup"
          aria-label={isVi ? "Chọn cỡ chữ hiển thị" : "Select display text size"}
          className="grid grid-cols-3 gap-1.5"
        >
          {(["compact", "standard", "large"] as const satisfies readonly UiTextScale[]).map((scaleKey) => {
            const meta = UI_TEXT_SCALE_CONFIG[scaleKey];
            const selected = activeTextScale === scaleKey;
            return (
              <Button
                key={scaleKey}
                type="button"
                variant="outline"
                size="sm"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ ...settings, textScale: scaleKey })}
                className={cn(
                  "h-auto py-2 px-1 text-xs font-medium whitespace-normal flex flex-col items-center gap-1",
                  SETTINGS_OPTION,
                )}
              >
                <span>{(isVi ? meta.labelVi : meta.labelEn).split(" (")[0]}</span>
                <span className={cn("font-mono text-micro", selected ? "text-primary" : "text-muted-foreground")}>
                  {meta.badge}
                </span>
              </Button>
            );
          })}
        </div>
      </section>

      {/* 4. Language & Live Clock Row */}
      <div className="grid grid-cols-1 @xl:grid-cols-2 gap-3.5 sm:gap-4">
        <section
          data-setting-section="desk-language"
          className={cn(
            "space-y-3",
            SETTINGS_SECTION,
            highlightedSection === "desk-language" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
          )}
        >
          <div>
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">
                {t.settings.language}
              </h3>
            </div>
          </div>

          <div>
            <div
              id="settings-locale-group"
              role="radiogroup"
              aria-label={t.settings.language}
              className="grid grid-cols-2 gap-2"
            >
              {LOCALES.map((loc) => {
                const active = settings.locale === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      onChange({
                        ...settings,
                        locale: loc as Locale,
                      })
                    }
                    className={cn(
                      "flex min-h-[44px] sm:min-h-[40px] items-center justify-between gap-1.5 px-3 py-2 text-left cursor-pointer touch-manipulation outline-none",
                      SETTINGS_OPTION,
                    )}
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold">
                        {LOCALE_LABEL[loc]}
                      </span>
                      <span className="font-mono text-micro uppercase text-muted-foreground">
                        {loc}
                      </span>
                    </div>
                    {active && <CheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section
          data-setting-section="desk-timezone"
          className={cn(
            "space-y-3",
            SETTINGS_SECTION,
            highlightedSection === "desk-timezone" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
          )}
        >
          <div>
            <h3 className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">
              {isVi ? "Múi giờ tính toán & hiển thị" : "Calculation & display timezone"}
            </h3>
            <p className="mt-0.5 text-micro text-muted-foreground">
              {isVi
                ? "Đồng bộ Trade Journal, Calendar, Shadow và Biểu đồ."
                : "Syncs Trade Journal, Calendar, Shadow, and Charts."}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label={isVi ? "Chọn múi giờ hiển thị" : "Select display timezone"}
            className="grid grid-cols-2 gap-2"
          >
            {DISPLAY_TIMEZONE_IDS.map((tzId: DisplayTimezoneId) => {
              const meta = DISPLAY_TIMEZONES[tzId];
              const active = normalizeDisplayTimezone(settings.displayTimezone) === tzId;
              return (
                <button
                  key={tzId}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange({ ...settings, displayTimezone: tzId })}
                  className={cn(
                    "flex min-h-[44px] sm:min-h-[40px] items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer touch-manipulation outline-none",
                    SETTINGS_OPTION,
                  )}
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold font-mono">{meta.label}</span>
                    <span className="block text-micro text-muted-foreground truncate">
                      {isVi ? meta.descVi : meta.descEn}
                    </span>
                  </div>
                  {active && <CheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </section>

        <section
          data-setting-section="desk-clock"
          className={cn(
            "@xl:col-span-2 flex flex-col gap-3",
            SETTINGS_SECTION,
            highlightedSection === "desk-clock" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">
                {isVi ? "Đồng hồ phiên giao dịch" : "Market session clock"}
              </h3>
            </div>
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <DualClock variant="panel" live />
          </div>
        </section>
      </div>

      {/* 5. PWA Install */}
      <section
        data-setting-section="desk-pwa"
        className={cn(
          SETTINGS_SECTION,
          highlightedSection === "desk-pwa" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
        <InstallAppSection />
      </section>

      {/* 6. Registered AI Tools Inventory */}
      <section
        data-setting-section="desk-tools"
        className={cn(
          SETTINGS_SECTION,
          highlightedSection === "desk-tools" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-2 ring-offset-background",
        )}
      >
        <div>
          <button
            type="button"
            aria-expanded={toolsExpanded}
            onClick={() => setToolsExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-foreground [overflow-wrap:anywhere]">
                {isVi
                  ? `Công cụ AI (${ALL_TOOL_IDS.length})`
                  : `Assistant tools (${ALL_TOOL_IDS.length})`}
              </span>
            </div>
            <ToggleChevron
              open={toolsExpanded}
              className="size-4 text-muted-foreground shrink-0"
            />
          </button>

          <CollapsibleContent open={toolsExpanded} innerClassName="mt-3 flex flex-wrap gap-1.5 border-t border-border-subtle pt-3">
            {ALL_TOOL_IDS.map((toolId) => (
              <code
                key={toolId}
                className={cn("rounded-lg px-2 py-1 font-mono text-micro text-foreground/90", FROSTED_PANEL_CHIP)}
              >
                {toolId}
              </code>
            ))}
          </CollapsibleContent>
        </div>
      </section>
    </div>
  );
}
