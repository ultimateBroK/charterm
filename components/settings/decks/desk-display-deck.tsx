"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIcon,
  CheckIcon,
  ClockIcon,
  DatabaseIcon,
  GlobeIcon,
  KeyRoundIcon,
  RefreshCwIcon,
  TypeIcon,
  WalletIcon,
  WrenchIcon,
  ZapIcon,
} from "lucide-react";
import { deskToast } from "@/lib/ui/toaster";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { ChoiceCards } from "@/components/panelui/choice-cards";
import { Label } from "@/components/panelui/label";
import { Switch } from "@/components/panelui/switch";
import {
  formatBrokerDelta,
  formatFeedAge,
  formatFeedBasisLabel,
  formatShortFeedLabel,
  useDataQualitySnapshot,
} from "@/lib/desk/data-quality-store";
import { DualClock } from "@/components/desk/dual-clock";
import { InstallAppSection } from "@/components/install-prompt";
import { ProprConfigDialog } from "@/components/propr/propr-config-dialog";
import { useTheme } from "@/components/theme-provider";
import { TOOLS } from "@/lib/ai/prompts/constants";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { LOCALES, LOCALE_LABEL, useI18n, type Locale } from "@/lib/i18n";
import {
  DEFAULT_TRACKING_ACCOUNT,
  UI_TEXT_SCALE_CONFIG,
  normalizeUiTextScale,
  persistDataSourceToServer,
  sanitizeTrackingAccountPreference,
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
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_BULL_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";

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
  const [proprConfigOpen, setProprConfigOpen] = useState(false);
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
        fetch("/api/mt5/account?includeHistory=0").then((r) => (r.ok ? r.json() : null)),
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
    onChange({
      ...settings,
      trackingAccount: sanitizeTrackingAccountPreference(next),
    });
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
    await refreshAccounts();
    return json;
  };

  const feedOptions: ReadonlyArray<{
    id: ForexDataSource;
    title: string;
    badge: string;
    descVi: string;
    descEn: string;
    accent: "bull" | "primary";
  }> = [
    {
      id: "propr",
      title: "Propr Live (Hyperliquid)",
      badge: "~4Hz WS",
      descVi: "Nến & giá Hyperliquid khớp 100% tài khoản Propr Live; tự fallback Gate nếu mã không niêm yết.",
      descEn: "Hyperliquid candles & ~4Hz marks matching Propr Live; falls back to Gate for unlisted pairs.",
      accent: "bull",
    },
    {
      id: "gate",
      title: "Gate TradFi WS",
      badge: "~250ms",
      descVi: "Luồng WebSocket 662 cặp FX, Kim loại, Chỉ số, Hàng hóa — không tốn quota.",
      descEn: "Sub-second WebSocket stream covering 662 FX, metals, indices & commodities.",
      accent: "bull",
    },
    {
      id: "mt5",
      title: "MetaTrader 5 Native",
      badge: "1:1 Broker",
      descVi: "Nến trực tiếp từ server MT5 local (~600ms), khớp tuyệt đối giá broker MT5.",
      descEn: "Direct local MT5 bridge stream matching exact MT5 broker quotes.",
      accent: "primary",
    },
  ];

  return (
    <div className="space-y-2.5">
      {/* 1. Price Data Source Selector */}
      <section
        data-setting-section="desk-datasource"
        className={cn(
          "rounded-2xl p-3.5 sm:p-4 space-y-3 transition-shadow",
          FROSTED_PANEL_CARD,
          highlightedSection === "desk-datasource" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <DatabaseIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
            <Label className="text-xs font-semibold truncate">
              {isVi ? "Nguồn dữ liệu giá (Biểu đồ & Watchlist)" : "Price Data Source (Charts & Watchlist)"}
            </Label>
          </div>
          <Badge variant="success" size="sm" dot className="font-mono uppercase text-[10px] shrink-0">
            {savingSource ? "..." : settings.dataSource}
          </Badge>
        </div>
        <div>
          <div
            role="radiogroup"
            aria-label={isVi ? "Chọn nguồn dữ liệu giá" : "Select price data source"}
            className="grid grid-cols-1 @md:grid-cols-3 gap-2"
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
                    "flex flex-col items-stretch justify-between gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? opt.accent === "bull"
                        ? FROSTED_PANEL_CARD_BULL_ACTIVE
                        : FROSTED_PANEL_CARD_ACTIVE
                      : FROSTED_PANEL_CARD_INTERACTIVE,
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground min-w-0">
                      {opt.id === "mt5" ? (
                        <ActivityIcon className="size-3.5 text-primary shrink-0" />
                      ) : (
                        <ZapIcon className="size-3.5 text-bull shrink-0" />
                      )}
                      <span className="truncate">{opt.title}</span>
                    </span>
                    {active && <CheckIcon className="size-3.5 text-primary shrink-0" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    {isVi ? opt.descVi : opt.descEn}
                  </p>
                  <div className="pt-0.5">
                    <Badge
                      variant={opt.accent === "bull" ? "success" : "secondary"}
                      size="sm"
                      className="font-mono text-[10px]"
                    >
                      {opt.badge}
                    </Badge>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Feed Status & Diagnostics (moved off StatusBar & chart canvas) */}
        <div className={cn("rounded-xl p-2.5 sm:p-3 space-y-2.5", FROSTED_PANEL_SUBCARD)}>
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
            const basisText = formatFeedBasisLabel(dataQuality.ageBasis);
            const shortSource = formatShortFeedLabel(dataQuality.feedSource);
            const isComplete = dataQuality.barCount >= dataQuality.expectedMinBars;
            return (
              <div className="space-y-2.5">
                <div
                  data-slot="settings-data-quality-status"
                  data-symbol={dataQuality.symbol}
                  data-status={dataQuality.status}
                  className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge
                      variant={
                        isFeedLive
                          ? "success"
                          : isFeedWarn
                            ? "warning"
                            : isFeedBad
                              ? "destructive"
                              : "default"
                      }
                      size="sm"
                      dot
                      className="font-mono text-[10px] font-semibold tracking-wide shrink-0"
                    >
                      {dataQuality.status}
                    </Badge>
                    <span className="font-mono text-[11px] font-medium text-foreground truncate">
                      {shortSource} · {dataQuality.symbol}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-muted-foreground shrink-0">
                    {dataQuality.ageMs !== null ? ageText : "—"}
                  </span>
                </div>
                <div className="grid grid-cols-2 @md:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                <div>
                  <div className="font-sans text-[10px] text-muted-foreground">
                    {isVi ? "Chênh broker (Δ)" : "Broker Δ (vs MT5)"}
                  </div>
                  <div className="font-semibold text-foreground">
                    {deltaText ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-muted-foreground">
                    {isVi ? "Độ trễ tick" : "Tick age"}
                  </div>
                  <div className="text-foreground">
                    {ageText}{" "}
                    <span className="font-sans text-[10px] text-muted-foreground">
                      ({basisText})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-muted-foreground">
                    {isVi ? "Trễ UI" : "UI lag"}
                  </div>
                  <div className="text-foreground">
                    {dataQuality.uiRxLagMs !== null && Number.isFinite(dataQuality.uiRxLagMs)
                      ? `${Math.max(0, Math.round(dataQuality.uiRxLagMs))}ms`
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-muted-foreground">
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
            <p className="text-[11px] text-muted-foreground">
              {isVi
                ? "Mở trang Terminal để xem độ chênh giá (Δ) và độ trễ feed trực tiếp."
                : "Open Terminal to inspect live broker price delta (Δ) and feed latency."}
            </p>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-2">
            <div className="min-w-0">
              <Label htmlFor="toggle-chart-dq-hud" className="text-[11px] font-medium text-foreground">
                {isVi
                  ? "Hiện thanh chất lượng dữ liệu trên chart"
                  : "Show Data Quality HUD on chart"}
              </Label>
              <p className="text-[10px] text-muted-foreground">
                {isVi
                  ? "Mặc định ẩn khi LIVE; cảnh báo vẫn tự hiện khi đứt feed hoặc thiếu nến."
                  : "Hidden by default when LIVE; abnormal states still show automatically."}
              </p>
            </div>
            <Switch
              id="toggle-chart-dq-hud"
              size="sm"
              checked={Boolean(settings.showDataQualityHud)}
              onCheckedChange={(checked) =>
                onChange({ ...settings, showDataQualityHud: Boolean(checked) })
              }
            />
          </div>
        </div>
      </section>

      {/* 2. Tracked Live Account Selector (Auto / MT5 / Propr Live accounts) */}
      <section
        data-setting-section="desk-account"
        className={cn(
          "rounded-2xl p-3.5 sm:p-4 space-y-3 transition-shadow",
          FROSTED_PANEL_CARD,
          highlightedSection === "desk-account" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <WalletIcon className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-foreground truncate">
                {isVi ? "Tài khoản theo dõi (Terminal, StatusBar & Portfolio)" : "Tracked Live Account"}
              </h3>
              <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                {isVi
                  ? "Chọn tự động ưu tiên MT5 hoặc chỉ định tài khoản cụ thể khi có cả MT5 và Propr."
                  : "Auto-prioritize MT5 or explicitly pin MT5 / a specific Propr Live account."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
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
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setProprConfigOpen(true)}
            >
              <KeyRoundIcon className="size-3" />
              <span>Propr API</span>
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
                "flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                trackingAccount.mode === "auto"
                  ? FROSTED_PANEL_CARD_ACTIVE
                  : FROSTED_PANEL_CARD_INTERACTIVE,
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    {isVi ? "Tự động (Ưu tiên MT5)" : "Auto (MT5 Priority)"}
                  </span>
                  <Badge variant="secondary" size="sm" className="font-mono text-[10px]">
                    AUTO
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  {isVi
                    ? "Ưu tiên MT5 nếu phát hiện kết nối; tự dùng Propr Live khi MT5 tắt."
                    : "Uses MT5 whenever connected; falls back to Propr Live when MT5 is offline."}
                </p>
              </div>
              {trackingAccount.mode === "auto" && (
                <CheckIcon className="size-3.5 text-primary shrink-0 mt-0.5" />
              )}
            </button>

            {/* Option B: Pin MetaTrader 5 */}
            <button
              type="button"
              role="radio"
              aria-checked={trackingAccount.mode === "mt5"}
              onClick={() => handleSelectTrackingAccount({ mode: "mt5", proprAccountId: trackingAccount.proprAccountId })}
              className={cn(
                "flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                trackingAccount.mode === "mt5"
                  ? FROSTED_PANEL_CARD_ACTIVE
                  : FROSTED_PANEL_CARD_INTERACTIVE,
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">MetaTrader 5</span>
                  <Badge
                    variant={discovered.mt5Connected ? "success" : "secondary"}
                    size="sm"
                    dot={discovered.mt5Connected}
                    className="font-mono text-[10px]"
                  >
                    {discovered.mt5Connected ? "ONLINE" : "OFFLINE"}
                  </Badge>
                </div>
                <p className="font-mono text-[11px] text-muted-foreground truncate">
                  {discovered.mt5Account
                    ? `#${discovered.mt5Account.login} · $${discovered.mt5Account.balance.toFixed(2)} · ${discovered.mt5Account.broker}`
                    : isVi
                      ? "Chưa phát hiện MT5 MCP local"
                      : "No local MT5 MCP detected"}
                </p>
              </div>
              {trackingAccount.mode === "mt5" && (
                <CheckIcon className="size-3.5 text-primary shrink-0 mt-0.5" />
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
                    "flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? FROSTED_PANEL_CARD_BULL_ACTIVE
                      : FROSTED_PANEL_CARD_INTERACTIVE,
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-foreground truncate">
                        Propr · {safeLabel}
                        {safePhase ? ` (${safePhase})` : ""}
                      </span>
                      <Badge
                        variant={isFunded ? "success" : "info"}
                        size="sm"
                        dot
                        className="font-mono text-[10px]"
                      >
                        {isFunded ? "FUNDED" : "CHALLENGE"}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground truncate">
                      ${acc.balance.toFixed(2)} {safeCurrency} · DD {acc.maxDailyLossPercent}%/{acc.maxDrawdownPercent}% ({acc.drawdownType})
                    </p>
                  </div>
                  {isSelected && <CheckIcon className="size-3.5 text-bull shrink-0 mt-0.5" />}
                </button>
              );
            })}
          </div>

          {!discovered.loading && discovered.proprAccounts.length === 0 && (
            <div className={cn("flex items-center justify-between gap-2 rounded-xl border-dashed px-3 py-2 text-[11px] text-muted-foreground", FROSTED_PANEL_SUBCARD)}>
              <span>
                {discovered.proprConfigured
                  ? isVi
                    ? "Đã kết nối Propr API nhưng chưa có tài khoản Challenge/Funded đang hoạt động."
                    : "Propr API connected, but no active Challenge/Funded account was found."
                  : isVi
                    ? "Chưa cấu hình Propr Live API Key — bấm nút Propr API để kết nối (chỉ đọc)."
                    : "Propr Live API Key not configured — click Propr API to connect (read-only)."}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 3. Appearance Swatch ChoiceCards */}
      <section
        data-setting-section="desk-appearance"
        className={cn(
          "rounded-2xl p-3.5 sm:p-4 space-y-3 transition-shadow",
          FROSTED_PANEL_CARD,
          highlightedSection === "desk-appearance" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground">
              {t.settings.appearance}
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {isVi
                ? "Hai bảng màu chuẩn terminal được tinh chỉnh độ tương phản."
                : "Two terminal-calibrated surfaces with verified AA contrast."}
            </p>
          </div>
          <Badge variant="outline" size="sm" className="font-mono text-[10px] shrink-0">
            {currentTheme === "dark" ? "AMOLED" : "PAPER"}
          </Badge>
        </div>

        <div>
          <ChoiceCards
            columns={2}
            aspect="16 / 5"
            value={currentTheme}
            onValueChange={(next) => {
              if (next === "dark" || next === "light") {
                setTheme(next, { event: lastThemePointerEventRef.current });
              }
            }}
            aria-label={t.settings.appearance}
          >
            {/* Obsidian Dark Swatch */}
            <ChoiceCards.Item
              value="dark"
              onClick={(e) => {
                lastThemePointerEventRef.current = e;
              }}
            >
              <ChoiceCards.Media className="p-2" style={{ backgroundColor: "#000000" }}>
                <div className="flex h-full w-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="h-1.5 w-10 rounded-full" style={{ backgroundColor: "#26282e" }} />
                    <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: "#4ade80" }} />
                  </div>
                  <div className="flex items-end gap-1.5 h-6">
                    <span className="w-1.5 h-3 rounded-xs" style={{ backgroundColor: "#ef4444" }} />
                    <span className="w-1.5 h-4 rounded-xs" style={{ backgroundColor: "#34d399" }} />
                    <span className="w-1.5 h-2.5 rounded-xs" style={{ backgroundColor: "#ef4444" }} />
                    <span className="w-1.5 h-5 rounded-xs" style={{ backgroundColor: "#34d399" }} />
                    <span className="w-1.5 h-6 rounded-xs" style={{ backgroundColor: "#34d399" }} />
                    <span className="ml-auto h-4 w-12 rounded-sm" style={{ backgroundColor: "#14161a" }} />
                  </div>
                </div>
              </ChoiceCards.Media>
              <ChoiceCards.Label>AMOLED Obsidian</ChoiceCards.Label>
              <ChoiceCards.Description>
                {isVi ? "Đen sâu 0-nit · Viền mảnh" : "True black 0-nit · Hairline"}
              </ChoiceCards.Description>
            </ChoiceCards.Item>

            {/* Bone Paper Light Swatch */}
            <ChoiceCards.Item
              value="light"
              onClick={(e) => {
                lastThemePointerEventRef.current = e;
              }}
            >
              <ChoiceCards.Media className="p-2" style={{ backgroundColor: "#f8f9fa" }}>
                <div className="flex h-full w-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="h-1.5 w-10 rounded-full" style={{ backgroundColor: "#cbd5e1" }} />
                    <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: "#0f766e" }} />
                  </div>
                  <div className="flex items-end gap-1.5 h-6">
                    <span className="w-1.5 h-3 rounded-xs" style={{ backgroundColor: "#dc2626" }} />
                    <span className="w-1.5 h-4 rounded-xs" style={{ backgroundColor: "#0f766e" }} />
                    <span className="w-1.5 h-2.5 rounded-xs" style={{ backgroundColor: "#dc2626" }} />
                    <span className="w-1.5 h-5 rounded-xs" style={{ backgroundColor: "#0f766e" }} />
                    <span className="w-1.5 h-6 rounded-xs" style={{ backgroundColor: "#0f766e" }} />
                    <span className="ml-auto h-4 w-12 rounded-sm" style={{ backgroundColor: "#e2e8f0" }} />
                  </div>
                </div>
              </ChoiceCards.Media>
              <ChoiceCards.Label>
                {isVi ? "Bone Paper Sáng" : "Bone Paper Light"}
              </ChoiceCards.Label>
              <ChoiceCards.Description>
                {isVi ? "Nền giấy dịu · Mực lục đậm" : "Warm paper · Deep teal ink"}
              </ChoiceCards.Description>
            </ChoiceCards.Item>
          </ChoiceCards>
        </div>
      </section>

      {/* 3b. Global UI & Chart Text Scale */}
      <section
        data-setting-section="desk-text-scale"
        className={cn(
          "rounded-2xl p-3.5 sm:p-4 space-y-3 transition-shadow",
          FROSTED_PANEL_CARD,
          highlightedSection === "desk-text-scale" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <TypeIcon className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-foreground">
                {isVi ? "Cỡ chữ & Độ nét hiển thị" : "Text Size & Legibility"}
              </h3>
              <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                {isVi
                  ? "Điều chỉnh cỡ chữ toàn giao diện, bảng HUD và nhãn trục biểu đồ sắc nét"
                  : "Scale global UI text, HUD cards, and chart axis labels sharply"}
              </p>
            </div>
          </div>
          <Badge variant="outline" size="sm" className="font-mono text-[10px] shrink-0">
            {UI_TEXT_SCALE_CONFIG[activeTextScale].badge}
          </Badge>
        </div>

        <div
          role="radiogroup"
          aria-label={isVi ? "Chọn cỡ chữ hiển thị" : "Select display text size"}
          className="grid grid-cols-3 gap-2"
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
                  "h-auto py-2.5 px-2.5 rounded-xl text-xs font-medium whitespace-normal flex flex-col items-center gap-0.5",
                  selected ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                )}
              >
                <span>{isVi ? meta.labelVi : meta.labelEn}</span>
                <span className="font-mono text-[10px] opacity-80">{meta.badge}</span>
              </Button>
            );
          })}
        </div>
      </section>

      {/* 4. Language & Live Clock Row */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <section
          data-setting-section="desk-language"
          className={cn(
            "rounded-2xl p-3.5 sm:p-4 space-y-3 transition-shadow",
            FROSTED_PANEL_CARD,
            highlightedSection === "desk-language" && "ring-2 ring-primary/60",
          )}
        >
          <div>
            <div className="flex items-center gap-2 min-w-0">
              <GlobeIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-foreground truncate">
                {t.settings.language}
              </h3>
            </div>
            <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
              {t.settings.languageHint}
            </p>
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
                      "flex min-h-[44px] sm:min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? FROSTED_PANEL_CARD_ACTIVE
                        : cn(FROSTED_PANEL_CARD_INTERACTIVE, "text-muted-foreground hover:text-foreground"),
                    )}
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold truncate">
                        {LOCALE_LABEL[loc]}
                      </span>
                      <span className="font-mono text-[10px] uppercase opacity-70">
                        {loc}
                      </span>
                    </div>
                    {active && <CheckIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section
          data-setting-section="desk-clock"
          className={cn(
            "rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 transition-shadow",
            FROSTED_PANEL_CARD,
            highlightedSection === "desk-clock" && "ring-2 ring-primary/60",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ClockIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-foreground truncate">
                {isVi ? "Đồng hồ phiên giao dịch" : "Market Session Clock"}
              </h3>
            </div>
            <Badge variant="success" size="sm" dot className="font-mono text-[10px] shrink-0">
              LIVE
            </Badge>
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
          "rounded-2xl p-3.5 sm:p-4 transition-shadow",
          FROSTED_PANEL_CARD,
          highlightedSection === "desk-pwa" && "ring-2 ring-primary/60",
        )}
      >
        <InstallAppSection />
      </section>

      {/* 6. Registered AI Tools Inventory */}
      <section
        data-setting-section="desk-tools"
        className={cn(
          "rounded-2xl p-3.5 sm:p-4 transition-shadow",
          FROSTED_PANEL_CARD,
          highlightedSection === "desk-tools" && "ring-2 ring-primary/60",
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
              <WrenchIcon className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-foreground truncate">
                {isVi
                  ? `Công cụ AI đã đăng ký (${ALL_TOOL_IDS.length})`
                  : `Registered AI Copilot Tools (${ALL_TOOL_IDS.length})`}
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
                className={cn("rounded-lg px-2 py-1 font-mono text-[11px] text-foreground/90", FROSTED_PANEL_CHIP)}
              >
                {toolId}
              </code>
            ))}
          </CollapsibleContent>
        </div>
      </section>

      <ProprConfigDialog
        open={proprConfigOpen}
        onOpenChange={setProprConfigOpen}
        configStatus={discovered.proprConfigStatus}
        onSave={handleSaveProprConfig}
      />
    </div>
  );
}
