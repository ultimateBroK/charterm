"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { Sheet } from "@/components/panelui/sheet";
import { Button } from "@/components/panelui/button";
import { Chip } from "@/components/panelui/chip";
import { Combobox } from "@/components/panelui/combobox";
import { Field } from "@/components/panelui/field";
import { Frame } from "@/components/panelui/frame";
import { Kpi } from "@/components/panelui/kpi";
import { Label } from "@/components/panelui/label";
import { Progress } from "@/components/panelui/progress";
import { Textarea } from "@/components/panelui/textarea";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  getJournalEntries,
  saveJournalEntry,
  syncJournalMapToServer,
  COMMON_SMC_TAGS,
  COMMON_EMOTIONS,
  type TradeJournalEntry,
  type TradeJournalGrade,
  type TradeJournalEmotion,
} from "@/lib/desk/trade-journal-storage";
import { SaveStatusBadge, type SaveStatus } from "@/components/ui/save-status-badge";
import {
  TagIcon,
  AwardIcon,
  HeartIcon,
  FileTextIcon,
  BarChart3Icon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { getProprBaseUnit, isProprAccount } from "@/lib/propr/volume-unit";
import { formatTradePrice } from "@/lib/common/formatting";
import { formatTradeDuration } from "@/lib/telegram/formatters";
import { cn } from "@/lib/utils";
import { SvgReplayViewer } from "@/components/trading/dialogs/svg-replay-viewer";
import type { OhlcBar, PositionChartLevels } from "@/lib/telegram/chart-image";
import {
  DirectionBadge,
  VolumeDisplay,
  PnlDisplay,
} from "@/components/trading/trading-atoms";

export const SMC_TAG_CATEGORIES = [
  {
    id: "structure",
    nameVi: "Cấu Trúc SMC",
    nameEn: "SMC Setups",
    badge: "SMC",
    color: "cyan",
    tags: [
      { key: "FVG (Fair Value Gap)", label: "FVG", desc: "Fair Value Gap" },
      { key: "Order Block (OB)", label: "Order Block", desc: "Order Block (OB)" },
      { key: "Liquidity Sweep", label: "Liquidity Sweep", desc: "Liquidity Sweep" },
      { key: "MSS / BOS", label: "MSS / BOS", desc: "Market Structure Shift / Break" },
    ],
  },
  {
    id: "session",
    nameVi: "Phiên & Timing",
    nameEn: "Session & Timing",
    badge: "Timing",
    color: "amber",
    tags: [
      { key: "London Killzone", label: "London Killzone", desc: "London Killzone (02:00-05:00 NY)" },
      { key: "New York Killzone", label: "New York Killzone", desc: "New York Killzone (07:00-10:00 NY)" },
      { key: "Asia Range Sweep", label: "Asia Sweep", desc: "Asia Range Sweep (20:00-00:00 NY)" },
      { key: "Silver Bullet", label: "Silver Bullet", desc: "ICT Silver Bullet Window" },
    ],
  },
  {
    id: "strategy",
    nameVi: "Chiến Lược",
    nameEn: "Trade Style",
    badge: "Style",
    color: "emerald",
    tags: [
      { key: "Trend Follow", label: "Trend Follow", desc: "Trend Continuation" },
      { key: "Breakout", label: "Breakout", desc: "Key Level Breakout" },
      { key: "Mean Reversion", label: "Mean Reversion", desc: "Mean Reversion / Pullback" },
      { key: "News Volatility", label: "News Volatility", desc: "High-Impact News Spike" },
    ],
  },
] as const;

const QUICK_CHIP_TAGS = [
  { key: "FVG (Fair Value Gap)", label: "FVG", color: "info" as const },
  { key: "Order Block (OB)", label: "Order Block", color: "info" as const },
  { key: "Liquidity Sweep", label: "Liquidity Sweep", color: "info" as const },
  { key: "MSS / BOS", label: "MSS / BOS", color: "info" as const },
  { key: "London Killzone", label: "London Killzone", color: "warning" as const },
  { key: "New York Killzone", label: "New York Killzone", color: "warning" as const },
  { key: "Silver Bullet", label: "Silver Bullet", color: "warning" as const },
  { key: "Trend Follow", label: "Trend Follow", color: "success" as const },
] as const;

const EMOTION_DESCRIPTIONS: Record<TradeJournalEmotion, { vi: string; en: string; dot: string }> = {
  Disciplined: {
    vi: "Đúng kế hoạch, đúng kỷ luật setup",
    en: "Followed plan & risk rules strictly",
    dot: "bg-bull",
  },
  Patient: {
    vi: "Chờ đủ xác nhận mới vào lệnh",
    en: "Waited for confirmation before entry",
    dot: "bg-info",
  },
  FOMO: {
    vi: "Vào vội vì sợ lỡ sóng",
    en: "Entered early out of fear of missing out",
    dot: "bg-warn",
  },
  Chased: {
    vi: "Đuổi giá khi nến đã chạy xa POI",
    en: "Chased price far beyond planned POI",
    dot: "bg-warn",
  },
  EarlyExit: {
    vi: "Đóng lệnh sớm trước TP vì lo sợ",
    en: "Closed winner prematurely out of anxiety",
    dot: "bg-warn",
  },
  Revenge: {
    vi: "Vào lệnh gỡ gạc sau lệnh thua",
    en: "Re-entered impulsively after a loss",
    dot: "bg-bear",
  },
};

export type TradeChartReviewDialogProps = {
  trade: (Mt5HistoryTrade | Mt5Position) | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTradeUpdated?: (ticket: number, entry: TradeJournalEntry) => void;
};

export function TradeChartReviewDialog({
  trade,
  open,
  onOpenChange,
  onTradeUpdated,
}: TradeChartReviewDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const sharedMt5 = useOptionalPortfolioMt5Data();
  const serverOffsetHours = sharedMt5?.serverOffsetHours;

  const [loading, setLoading] = useState(false);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [bars, setBars] = useState<OhlcBar[] | null>(null);
  const [levels, setLevels] = useState<PositionChartLevels | null>(null);
  const [stats, setStats] = useState<{ duration?: string; pips?: number; [key: string]: unknown } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreenChart, setIsFullscreenChart] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chart" | "journal">("chart");
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setIsFullscreenChart(false);
      setMobileTab("chart");
    }
  }, [open, trade?.ticket]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreenChart) {
        e.stopPropagation();
        setIsFullscreenChart(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isFullscreenChart]);

  // Journal form state
  const [tags, setTags] = useState<string[]>([]);
  const [grade, setGrade] = useState<TradeJournalGrade | undefined>(undefined);
  const [emotion, setEmotion] = useState<TradeJournalEmotion | undefined>(undefined);
  const [notes, setNotes] = useState<string>("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
      if (savedResetRef.current) clearTimeout(savedResetRef.current);
    };
  }, []);

  // Load existing reflection entry when trade changes
  useEffect(() => {
    if (!trade) return;
    const entries = getJournalEntries();
    const existing = entries[trade.ticket];
    if (existing) {
      setTags(existing.tags || []);
      setGrade(existing.grade);
      setEmotion(existing.emotion);
      setNotes(existing.notes || "");
    } else {
      setTags([]);
      setGrade(undefined);
      setEmotion(undefined);
      setNotes("");
    }
    setSaveStatus("idle");
    setSaveError(null);
    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    if (savedResetRef.current) {
      clearTimeout(savedResetRef.current);
      savedResetRef.current = null;
    }
  }, [trade]);

  // Fetch M30 chart when opened
  const fetchChart = useCallback(async () => {
    if (!trade) return;
    setLoading(true);
    setError(null);

    try {
      const isClosed = "closePrice" in trade;
      const closePrice = isClosed ? trade.closePrice : (trade as Mt5Position).currentPrice;
      const closeTime = isClosed ? trade.closeTime : undefined;

      const params = new URLSearchParams({
        ticket: String(trade.ticket),
        symbol: trade.symbol,
        type: trade.type,
        openPrice: String(trade.openPrice),
        closePrice: String(closePrice || trade.openPrice),
        sl: String(trade.sl || 0),
        tp: String(trade.tp || 0),
        volume: String(trade.volume),
        profit: String(trade.profit),
        openTime: trade.openTime || "",
        format: "json",
        language: locale,
      });
      if (closeTime) {
        params.set("closeTime", closeTime);
      }

      const res = await fetch(`/api/mt5/trade-chart?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to generate chart`);
      }
      const data = await res.json();
      if (!data.success || (!data.svg && !Array.isArray(data.bars))) {
        throw new Error(data.error || "Failed to generate chart");
      }
      setSvgContent(data.svg ?? null);
      setBars(Array.isArray(data.bars) ? data.bars : null);
      setLevels(data.levels ?? null);
      setStats(data.stats);
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : undefined) ||
          (isVi ? "Lỗi tải biểu đồ M30" : "Failed to load M30 candlestick chart")
      );
    } finally {
      setLoading(false);
    }
  }, [trade, locale, isVi]);

  useEffect(() => {
    if (open && trade) {
      fetchChart();
    } else {
      setSvgContent(null);
      setBars(null);
      setLevels(null);
      setStats(null);
      setError(null);
    }
  }, [open, trade, fetchChart]);

  const flushJournalSync = useCallback(async () => {
    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    if (savedResetRef.current) {
      clearTimeout(savedResetRef.current);
      savedResetRef.current = null;
    }
    const seq = ++saveSeqRef.current;
    setSaveStatus("saving");
    setSaveError(null);
    const res = await syncJournalMapToServer(JSON.stringify(getJournalEntries()));
    if (seq !== saveSeqRef.current) return;
    if (res.ok) {
      setSaveStatus("saved");
      savedResetRef.current = setTimeout(() => {
        setSaveStatus((cur) => (cur === "saved" ? "idle" : cur));
      }, 2400);
    } else {
      setSaveStatus("error");
      setSaveError(res.error ?? "Save failed");
    }
  }, []);

  // Handle auto-saving reflection entry (local immediately, server debounced for typing)
  const persistChanges = useCallback(
    (
      newTags: string[],
      newGrade?: TradeJournalGrade,
      newEmotion?: TradeJournalEmotion,
      newNotes?: string,
      debounceMs = 0,
    ) => {
      if (!trade) return;
      const updated = saveJournalEntry(
        trade.ticket,
        {
          tags: newTags,
          grade: newGrade,
          emotion: newEmotion,
          notes: newNotes,
        },
        { skipServerSync: true },
      );
      if (onTradeUpdated) {
        onTradeUpdated(trade.ticket, updated);
      }
      if (saveDebounceRef.current) {
        clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
      setSaveStatus("saving");
      setSaveError(null);
      if (debounceMs > 0) {
        saveDebounceRef.current = setTimeout(() => {
          void flushJournalSync();
        }, debounceMs);
      } else {
        void flushJournalSync();
      }
    },
    [trade, onTradeUpdated, flushJournalSync],
  );

  const handleTagsChange = (nextTags: string[]) => {
    const deduped = Array.from(new Set(nextTags.map((t) => t.trim()).filter(Boolean)));
    setTags(deduped);
    persistChanges(deduped, grade, emotion, notes);
  };

  const selectGrade = (g: TradeJournalGrade) => {
    const next = grade === g ? undefined : g;
    setGrade(next);
    persistChanges(tags, next, emotion, notes);
  };

  const handleEmotionChange = (next: string | undefined) => {
    const typed = next as TradeJournalEmotion | undefined;
    setEmotion(typed);
    persistChanges(tags, grade, typed, notes);
  };

  const handleNotesChange = (val: string) => {
    setNotes(val);
    persistChanges(tags, grade, emotion, val, 400);
  };

  const handleResetJournal = () => {
    setTags([]);
    setGrade(undefined);
    setEmotion(undefined);
    setNotes("");
    persistChanges([], undefined, undefined, "");
  };

  // Download high-resolution PNG
  const handleDownloadPng = async () => {
    if (!trade) return;
    try {
      const isClosed = "closePrice" in trade;
      const closePrice = isClosed ? trade.closePrice : (trade as Mt5Position).currentPrice;
      const closeTime = isClosed ? trade.closeTime : undefined;

      const params = new URLSearchParams({
        ticket: String(trade.ticket),
        symbol: trade.symbol,
        type: trade.type,
        openPrice: String(trade.openPrice),
        closePrice: String(closePrice || trade.openPrice),
        sl: String(trade.sl || 0),
        tp: String(trade.tp || 0),
        volume: String(trade.volume),
        profit: String(trade.profit),
        openTime: trade.openTime || "",
        format: "png",
        language: locale,
      });
      if (closeTime) params.set("closeTime", closeTime);

      const res = await fetch(`/api/mt5/trade-chart?${params.toString()}`);
      if (!res.ok) {
        throw new Error(isVi ? "Tải ảnh PNG thất bại" : "Failed to download PNG");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${trade.symbol}-ticket-${trade.ticket}-m30.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      alert((err instanceof Error ? err.message : undefined) || (isVi ? "Không thể tải ảnh PNG" : "Unable to download PNG"));
    }
  };

  const isClosed = trade ? "closePrice" in trade : false;
  const currentOrClosePrice = trade
    ? (isClosed ? (trade as Mt5HistoryTrade).closePrice : (trade as Mt5Position).currentPrice)
    : 0;

  const durationStr = useMemo(() => {
    if (!trade) return "-";
    return (
      formatTradeDuration(
        trade.openTime,
        isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined,
        isVi,
        serverOffsetHours
      ) ||
      stats?.duration ||
      "-"
    );
  }, [trade, isClosed, isVi, serverOffsetHours, stats?.duration]);

  const customTags = useMemo(
    () => tags.filter((t) => !COMMON_SMC_TAGS.includes(t as (typeof COMMON_SMC_TAGS)[number])),
    [tags]
  );

  const completedCount = useMemo(() => {
    let count = 0;
    if (tags.length > 0) count++;
    if (grade) count++;
    if (emotion) count++;
    if (notes.trim().length > 0) count++;
    return count;
  }, [tags.length, grade, emotion, notes]);

  if (!trade) return null;

  const positiveEmotions = COMMON_EMOTIONS.filter((e) => e.id === "Disciplined" || e.id === "Patient");
  const biasEmotions = COMMON_EMOTIONS.filter((e) => e.id !== "Disciplined" && e.id !== "Patient");
  const selectedEmotionLabel = emotion
    ? COMMON_EMOTIONS.find((e) => e.id === emotion)?.[isVi ? "labelVi" : "labelEn"] ?? ""
    : "";
  const pipsVal = stats?.pips as number | undefined;

  return (
    <Sheet side="right" open={open} onOpenChange={onOpenChange}>
      <Sheet.Content
        detached={true}
        showClose={false}
        showGrabber={false}
        blur={false}
        className={cn(
          "w-[min(calc(100vw-1rem),1220px)] max-w-none h-full rounded-2xl text-foreground p-0 gap-0 flex flex-col overflow-hidden",
          isFullscreenChart && "sm:w-[calc(100vw-1.5rem)]"
        )}
      >
        <div ref={setPortalContainer} className="flex flex-col flex-1 min-h-0">
          <Sheet.Header className="px-4 py-3 border-b border-foreground/[0.08] dark:border-white/[0.10] bg-transparent shrink-0 flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <Sheet.Title className="text-base sm:text-lg font-bold tracking-tight text-foreground flex items-center gap-2 truncate font-mono">
                <span>{trade.symbol}</span>
              </Sheet.Title>
              <DirectionBadge type={trade.type} size="xs" />
              <VolumeDisplay
                volume={trade.volume}
                unit={
                  isProprAccount(sharedMt5?.account, sharedMt5?.activeProvider) ||
                  trade.comment?.toLowerCase().startsWith("propr ")
                    ? getProprBaseUnit(trade.symbol)
                    : "Lot"
                }
                size="xs"
                className="font-semibold text-muted-foreground"
              />
              <span className="inline-flex items-center rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2 py-0.5 font-mono text-micro text-muted-foreground shrink-0">
                #{trade.ticket}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2.5 py-0.5 text-micro font-medium text-foreground/80 shrink-0">
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    isClosed ? "bg-muted-foreground/60" : "bg-bull"
                  )}
                />
                {isClosed ? (isVi ? "Đã đóng" : "Closed") : (isVi ? "Đang mở" : "Open")}
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <SaveStatusBadge
                status={saveStatus}
                error={saveError}
                isVi={isVi}
                scopeLabel="DB"
                onRetry={() => void flushJournalSync()}
                className="hidden sm:inline-flex"
              />
              <div className="text-right">
                <div className="text-micro text-muted-foreground leading-none mb-0.5">
                  {isVi ? "Lợi nhuận ròng" : "Net PnL"}
                </div>
                <PnlDisplay value={trade.profit} size="md" />
              </div>
              <Sheet.Close
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={isVi ? "Đóng" : "Close"}
                    className="size-8 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] text-muted-foreground hover:text-foreground hover:bg-foreground/[0.10] dark:hover:bg-white/[0.12] shrink-0"
                  />
                }
              >
                <XIcon className="size-3.5" />
              </Sheet.Close>
            </div>
          </Sheet.Header>

          {/* Mobile Tab Switcher (Visible only on < lg screens) */}
          {!isFullscreenChart && (
            <div className="lg:hidden flex items-center border-b border-foreground/[0.08] dark:border-white/[0.08] bg-foreground/[0.02] dark:bg-white/[0.02] px-3 py-2 shrink-0">
              <div className="grid grid-cols-2 gap-1 w-full rounded-full bg-foreground/[0.045] dark:bg-white/[0.05] p-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMobileTab("chart")}
                  aria-pressed={mobileTab === "chart"}
                  data-active={mobileTab === "chart" ? "true" : undefined}
                  className="h-8 rounded-full gap-1.5 text-xs font-medium text-muted-foreground aria-pressed:bg-white aria-pressed:text-foreground aria-pressed:font-semibold dark:aria-pressed:bg-white/[0.14] dark:aria-pressed:text-foreground"
                >
                  <BarChart3Icon className="size-3.5" />
                  <span>{isVi ? "Biểu Đồ" : "Chart"}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMobileTab("journal")}
                  aria-pressed={mobileTab === "journal"}
                  data-active={mobileTab === "journal" ? "true" : undefined}
                  className="h-8 rounded-full gap-1.5 text-xs font-medium text-muted-foreground aria-pressed:bg-white aria-pressed:text-foreground aria-pressed:font-semibold dark:aria-pressed:bg-white/[0.14] dark:aria-pressed:text-foreground"
                >
                  <FileTextIcon className="size-3.5" />
                  <span>{isVi ? "Nhật Ký" : "Journal"}</span>
                  {completedCount > 0 && (
                    <span className="inline-flex items-center justify-center rounded-full bg-foreground/[0.08] dark:bg-white/[0.10] px-1.5 h-4 text-micro font-mono">
                      {completedCount}
                    </span>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Main Dialog Body */}
          <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-hidden flex flex-col">
            {isFullscreenChart ? (
              <SvgReplayViewer
                svgContent={svgContent}
                bars={bars}
                levels={levels}
                loading={loading}
                error={error}
                onReload={fetchChart}
                isFullscreen={true}
                onToggleFullscreen={() => setIsFullscreenChart(false)}
                ticket={trade.ticket}
                symbol={trade.symbol}
                onDownloadPng={handleDownloadPng}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full min-h-0">
                {/* Left Column: Full-height M30 Chart + Unclipped 3x2 PanelUI KPI Band */}
                <div
                  className={cn(
                    "lg:col-span-7 xl:col-span-7 2xl:col-span-8 flex flex-col gap-2.5 min-h-0 min-w-0 h-full",
                    mobileTab !== "chart" && "hidden lg:flex"
                  )}
                >
                  <div className="flex-1 min-h-[280px] flex flex-col">
                    <SvgReplayViewer
                      svgContent={svgContent}
                      bars={bars}
                      levels={levels}
                      loading={loading}
                      error={error}
                      onReload={fetchChart}
                      isFullscreen={false}
                      onToggleFullscreen={() => setIsFullscreenChart(true)}
                      ticket={trade.ticket}
                      symbol={trade.symbol}
                      onDownloadPng={handleDownloadPng}
                    />
                  </div>

                  {/* 3x2 PanelUI Frame Band + Kpi.Group so zero labels/values ever truncate */}
                  <Frame
                    variant="band"
                    className="shrink-0 rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black shadow-none"
                  >
                    <Frame.Panel className="rounded-xl p-3 flex flex-col gap-2.5 bg-transparent border-0 shadow-none">
                      <Kpi.Group orientation="horizontal" className="grid grid-cols-3 divide-x divide-foreground/[0.07] dark:divide-white/[0.07]">
                        <Kpi className="px-2.5 first:ps-0 last:pe-0 gap-0.5">
                          <Kpi.Title className="text-micro text-muted-foreground">
                            {isVi ? "Giá Vào (Entry)" : "Entry Price"}
                          </Kpi.Title>
                          <Kpi.Value className="text-base sm:text-lg font-mono tabular-nums text-foreground">
                            {formatTradePrice(trade.openPrice, trade.symbol)}
                          </Kpi.Value>
                        </Kpi>
                        <Kpi className="px-2.5 first:ps-0 last:pe-0 gap-0.5">
                          <Kpi.Title className="text-micro text-muted-foreground">
                            {isClosed ? (isVi ? "Giá Thoát" : "Exit Price") : (isVi ? "Giá Hiện Tại" : "Current Price")}
                          </Kpi.Title>
                          <Kpi.Value className="text-base sm:text-lg font-mono tabular-nums text-foreground">
                            {currentOrClosePrice ? formatTradePrice(currentOrClosePrice, trade.symbol) : "-"}
                          </Kpi.Value>
                        </Kpi>
                        <Kpi className="px-2.5 first:ps-0 last:pe-0 gap-0.5">
                          <Kpi.Title className="text-micro text-muted-foreground flex items-center gap-1.5">
                            {trade.sl && trade.sl > 0 && <span className="size-1.5 rounded-full bg-bear/80 shrink-0" />}
                            <span>Stop Loss (SL)</span>
                          </Kpi.Title>
                          <Kpi.Value
                            className={cn(
                              "text-base sm:text-lg",
                              trade.sl && trade.sl > 0 ? "font-mono tabular-nums text-foreground" : "text-muted-foreground font-medium"
                            )}
                          >
                            {trade.sl && trade.sl > 0 ? formatTradePrice(trade.sl, trade.symbol) : (isVi ? "Không đặt" : "None")}
                          </Kpi.Value>
                        </Kpi>
                      </Kpi.Group>

                      <Kpi.Separator className="bg-foreground/[0.07] dark:bg-white/[0.07]" />

                      <Kpi.Group orientation="horizontal" className="grid grid-cols-3 divide-x divide-foreground/[0.07] dark:divide-white/[0.07]">
                        <Kpi className="px-2.5 first:ps-0 last:pe-0 gap-0.5">
                          <Kpi.Title className="text-micro text-muted-foreground flex items-center gap-1.5">
                            {trade.tp && trade.tp > 0 && <span className="size-1.5 rounded-full bg-bull/80 shrink-0" />}
                            <span>Take Profit (TP)</span>
                          </Kpi.Title>
                          <Kpi.Value
                            className={cn(
                              "text-base sm:text-lg",
                              trade.tp && trade.tp > 0 ? "font-mono tabular-nums text-foreground" : "text-muted-foreground font-medium"
                            )}
                          >
                            {trade.tp && trade.tp > 0 ? formatTradePrice(trade.tp, trade.symbol) : (isVi ? "Không đặt" : "None")}
                          </Kpi.Value>
                        </Kpi>
                        <Kpi className="px-2.5 first:ps-0 last:pe-0 gap-0.5">
                          <Kpi.Title className="text-micro text-muted-foreground">
                            {isVi ? "Pips Đạt Được" : "Pips Captured"}
                          </Kpi.Title>
                          <Kpi.Value
                            className={cn(
                              "text-base sm:text-lg font-mono tabular-nums",
                              pipsVal !== undefined ? (pipsVal > 0 ? "text-bull" : pipsVal < 0 ? "text-bear" : "text-foreground") : "text-foreground"
                            )}
                          >
                            {pipsVal !== undefined ? `${pipsVal > 0 ? "+" : ""}${pipsVal} pips` : "-"}
                          </Kpi.Value>
                        </Kpi>
                        <Kpi className="px-2.5 first:ps-0 last:pe-0 gap-0.5">
                          <Kpi.Title className="text-micro text-muted-foreground">
                            {isVi ? "Thời Lượng Giữ" : "Holding Duration"}
                          </Kpi.Title>
                          <Kpi.Value className="text-base sm:text-lg font-mono tabular-nums text-foreground">
                            {durationStr}
                          </Kpi.Value>
                        </Kpi>
                      </Kpi.Group>
                    </Frame.Panel>
                  </Frame>
                </div>

                {/* Right Column: PanelUI Frame + Combobox + Chip.Group + ButtonGroup + Field/Textarea */}
                <div
                  className={cn(
                    "lg:col-span-5 xl:col-span-5 2xl:col-span-4 flex flex-col min-h-0 min-w-0 h-full",
                    mobileTab !== "journal" && "hidden lg:flex"
                  )}
                >
                  <Frame className="flex-1 min-h-0 rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-foreground/[0.015] dark:bg-black shadow-none overflow-hidden">
                    <Frame.Header className="px-4 py-2.5 border-b border-foreground/[0.08] dark:border-white/[0.10] bg-transparent">
                      <Frame.Title className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <FileTextIcon className="size-3.5 text-muted-foreground" />
                        <span>{isVi ? "Nhật Ký & Đánh Giá Lệnh" : "Trade Journal & Reflection"}</span>
                      </Frame.Title>
                      <Frame.Action className="flex items-center gap-1.5">
                        {saveStatus !== "idle" ? (
                          <SaveStatusBadge
                            status={saveStatus}
                            error={saveError}
                            isVi={isVi}
                            scopeLabel="DB"
                            compact
                            onRetry={() => void flushJournalSync()}
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2.5 py-0.5 text-micro font-mono text-muted-foreground">
                            {completedCount === 4 && <span className="size-1.5 rounded-full bg-bull shrink-0" />}
                            {completedCount}/4
                          </span>
                        )}
                      </Frame.Action>
                    </Frame.Header>

                    <Frame.Panel className="flex-1 min-h-0 rounded-none border-t-0 bg-transparent divide-y divide-foreground/[0.07] dark:divide-white/[0.07] overflow-y-auto overscroll-contain">
                      {/* Section 1: SMC / ICT Setup Tags via PanelUI multi-Combobox + quick Chip.Group */}
                      <Frame.Section className="p-3.5 space-y-2.5 divide-y-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                            <TagIcon className="size-3.5 text-muted-foreground" />
                            <span>SMC / ICT Setup Tags</span>
                          </span>
                          {tags.length > 0 && (
                            <span className="inline-flex items-center rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] px-2 py-0.5 text-micro font-medium text-foreground/80">
                              <span className="font-mono tabular-nums mr-1">{tags.length}</span>{isVi ? "đã chọn" : "selected"}
                            </span>
                          )}
                        </div>

                        <Combobox
                          mode="multiple"
                          value={tags}
                          onValueChange={handleTagsChange}
                          allowCustomValue
                          clearable
                          openOnFocus
                          container={portalContainer}
                          contentWidth="field"
                          accessibilityLabel="SMC / ICT Setup Tags"
                          placeholder={
                            isVi
                              ? "Tìm hoặc gõ tag mới + Enter..."
                              : "Search setup tags or type custom..."
                          }
                          emptyMessage={isVi ? "Không tìm thấy tag" : "No matching tags"}
                          listClassName="max-h-[min(15rem,calc(var(--available-height,15rem)-2px))]"
                        >
                          {SMC_TAG_CATEGORIES.map((group) => (
                            <Combobox.Group
                              key={group.id}
                              label={isVi ? `${group.badge}: ${group.nameVi}` : `${group.badge}: ${group.nameEn}`}
                            >
                              {group.tags.map((t) => (
                                <Combobox.Item
                                  key={t.key}
                                  value={t.key}
                                  label={t.label}
                                  description={t.desc}
                                  start={
                                    <span
                                      className={cn(
                                        "size-2 rounded-full",
                                        group.color === "cyan" && "bg-info",
                                        group.color === "amber" && "bg-warn",
                                        group.color === "emerald" && "bg-bull"
                                      )}
                                    />
                                  }
                                />
                              ))}
                            </Combobox.Group>
                          ))}
                          {customTags.length > 0 && (
                            <Combobox.Group label={isVi ? "Tag Tùy Chỉnh" : "Custom Tags"}>
                              {customTags.map((custom) => (
                                <Combobox.Item
                                  key={custom}
                                  value={custom}
                                  label={`#${custom}`}
                                  start={<span className="size-2 rounded-full bg-primary" />}
                                />
                              ))}
                            </Combobox.Group>
                          )}
                        </Combobox>

                        {/* 1-click quick chips that wrap naturally without ever clipping labels */}
                        <div className="space-y-1">
                          <span className="text-micro font-medium text-muted-foreground">
                            {isVi ? "Chọn nhanh setup phổ biến" : "Quick setup picks"}
                          </span>
                          <Chip.Group
                            value={tags}
                            onValueChange={handleTagsChange}
                            className="gap-1.5"
                            aria-label={isVi ? "Chọn nhanh setup" : "Quick setup tags"}
                          >
                            {QUICK_CHIP_TAGS.map((item) => (
                              <Chip
                                key={item.key}
                                value={item.key}
                                size="sm"
                                className="shadow-none backdrop-blur-none border-foreground/[0.10] dark:border-white/[0.12] bg-foreground/[0.03] dark:bg-white/[0.04] text-muted-foreground hover:text-foreground hover:bg-foreground/[0.07] dark:hover:bg-white/[0.08] data-pressed:bg-foreground/[0.12] dark:data-pressed:bg-white/[0.14] data-pressed:text-foreground data-pressed:border-foreground/[0.22] dark:data-pressed:border-white/[0.24]"
                              >
                                {item.label}
                              </Chip>
                            ))}
                          </Chip.Group>
                        </div>
                      </Frame.Section>

                      {/* Section 2: Execution Grade (ButtonGroup) + Psychological State (Combobox) */}
                      <Frame.Section className="p-3.5 space-y-3 divide-y-0">
                        {/* Execution Grade segmented pill track */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              <AwardIcon className="size-3.5 text-muted-foreground" />
                              <span>{isVi ? "Đánh Giá Thực Thi (Grade)" : "Execution Grade"}</span>
                            </span>
                            {grade && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] px-2.5 py-0.5 text-micro font-mono font-bold text-foreground">
                                <span
                                  className={cn(
                                    "size-1.5 rounded-full shrink-0",
                                    grade === "A+" || grade === "A"
                                      ? "bg-bull"
                                      : grade === "B"
                                        ? "bg-info"
                                        : grade === "C"
                                          ? "bg-warn"
                                          : "bg-bear"
                                  )}
                                />
                                {grade}
                              </span>
                            )}
                          </div>

                          <div
                            role="group"
                            aria-label={isVi ? "Đánh giá thực thi" : "Execution Grade"}
                            className="grid grid-cols-5 gap-1 w-full rounded-full bg-foreground/[0.045] dark:bg-white/[0.05] p-1 border border-foreground/[0.08] dark:border-white/[0.09]"
                          >
                            {(["A+", "A", "B", "C", "D"] as TradeJournalGrade[]).map((g) => {
                              const active = grade === g;
                              return (
                                <Button
                                  key={g}
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => selectGrade(g)}
                                  aria-pressed={active}
                                  data-active={active ? "true" : undefined}
                                  className="h-8 rounded-full border border-transparent bg-transparent font-mono font-semibold text-xs text-muted-foreground shadow-none hover:bg-foreground/[0.06] hover:text-foreground dark:hover:bg-white/[0.08] aria-pressed:bg-white aria-pressed:text-foreground aria-pressed:border-foreground/[0.14] aria-pressed:shadow-[0_1px_4px_-1px_rgb(15_23_42/0.12)] dark:aria-pressed:bg-white/[0.14] dark:aria-pressed:text-foreground dark:aria-pressed:border-white/[0.20] dark:aria-pressed:shadow-none"
                                >
                                  {g}
                                </Button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Psychological State searchable grouped Combobox */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              <HeartIcon className="size-3.5 text-muted-foreground" />
                              <span>{isVi ? "Trạng Thái Tâm Lý" : "Psychological State"}</span>
                            </span>
                            {emotion && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] px-2.5 py-0.5 text-micro font-medium text-foreground/85">
                                <span
                                  className={cn(
                                    "size-1.5 rounded-full shrink-0",
                                    EMOTION_DESCRIPTIONS[emotion]?.dot ?? "bg-muted-foreground"
                                  )}
                                />
                                {COMMON_EMOTIONS.find((e) => e.id === emotion)?.[isVi ? "labelVi" : "labelEn"]}
                              </span>
                            )}
                          </div>

                          <Combobox
                            mode="single"
                            value={emotion}
                            onValueChange={handleEmotionChange}
                            clearable
                            openOnFocus
                            filter={(option, query) => {
                              const needle = query.trim().toLowerCase();
                              if (!needle) return true;
                              if (selectedEmotionLabel && needle === selectedEmotionLabel.toLowerCase()) {
                                return true;
                              }
                              return option.label.toLowerCase().includes(needle);
                            }}
                            container={portalContainer}
                            contentWidth="field"
                            accessibilityLabel={isVi ? "Trạng thái tâm lý" : "Psychological State"}
                            placeholder={
                              isVi
                                ? "Chọn hoặc gõ trạng thái tâm lý..."
                                : "Search or select psychological state..."
                            }
                            emptyMessage={isVi ? "Không khớp trạng thái nào" : "No matching state"}
                            listClassName="max-h-[min(14rem,calc(var(--available-height,14rem)-2px))]"
                          >
                            <Combobox.Group label={isVi ? "Kỷ Luật & Kiên Nhẫn" : "Disciplined Mindset"}>
                              {positiveEmotions.map((emo) => {
                                const meta = EMOTION_DESCRIPTIONS[emo.id];
                                return (
                                  <Combobox.Item
                                    key={emo.id}
                                    value={emo.id}
                                    label={isVi ? emo.labelVi : emo.labelEn}
                                    description={isVi ? meta.vi : meta.en}
                                    start={<span className={cn("size-2 rounded-full", meta.dot)} />}
                                  />
                                );
                              })}
                            </Combobox.Group>
                            <Combobox.Group label={isVi ? "Cảnh Báo Tâm Lý" : "Emotional Risk Biases"}>
                              {biasEmotions.map((emo) => {
                                const meta = EMOTION_DESCRIPTIONS[emo.id];
                                return (
                                  <Combobox.Item
                                    key={emo.id}
                                    value={emo.id}
                                    label={isVi ? emo.labelVi : emo.labelEn}
                                    description={isVi ? meta.vi : meta.en}
                                    start={<span className={cn("size-2 rounded-full", meta.dot)} />}
                                  />
                                );
                              })}
                            </Combobox.Group>
                          </Combobox>
                        </div>
                      </Frame.Section>

                      {/* Section 3: Reflections & Lessons filling remaining height */}
                      <Frame.Section className="p-3.5 flex-1 min-h-[170px] flex flex-col divide-y-0">
                        <Field className="flex-1 min-h-0 flex flex-col gap-1.5">
                          <Field.Label>
                            <FileTextIcon className="size-3.5 shrink-0" />
                            <Label.Text className="text-xs font-semibold">
                              {isVi ? "Ghi Chú Phản Tư & Bài Học" : "Reflections & Lessons"}
                            </Label.Text>
                            <Label.Action className="text-micro">
                              <span className="font-mono tabular-nums">{notes.length}</span> {isVi ? "ký tự" : "chars"}
                            </Label.Action>
                          </Field.Label>

                          <Textarea
                            value={notes}
                            onChange={(e) => handleNotesChange(e.target.value)}
                            autoResize={false}
                            size="sm"
                            placeholder={
                              isVi
                                ? "Ghi chép lý do vào lệnh: bối cảnh M30/H1, thanh khoản quét ở đâu, phản ứng Order Block thế nào? Có tuân thủ kỷ luật không? Bài học cho lệnh tiếp theo..."
                                : "Record execution rationale: M30/H1 context, liquidity sweeps, Order Block reactions. Was discipline maintained? Key lessons for next trade..."
                            }
                            className="flex-1 min-h-[120px] text-xs leading-relaxed"
                          />

                          <Field.Description className="text-micro">
                            {isVi ? "Tự động lưu theo ticket" : "Auto-saved by ticket"}
                          </Field.Description>
                        </Field>
                      </Frame.Section>
                    </Frame.Panel>

                    <Frame.Footer className="justify-between gap-3 px-4 py-2.5 border-t border-foreground/[0.08] dark:border-white/[0.10] bg-transparent">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <span className="text-micro text-muted-foreground shrink-0">
                          {isVi ? "Hoàn thiện" : "Review"} <span className="font-mono tabular-nums">{completedCount}/4</span>
                        </span>
                        <Progress
                          value={(completedCount / 4) * 100}
                          size="xs"
                          color={completedCount === 4 ? "success" : "muted"}
                          trackClassName="bg-foreground/[0.08] dark:bg-white/[0.10]"
                          indicatorClassName={completedCount === 4 ? "bg-bull" : "bg-foreground/75 dark:bg-white/80"}
                          className="flex-1 min-w-0"
                          aria-label={isVi ? "Tiến độ nhật ký lệnh" : "Journal completion"}
                        />
                      </div>
                      {completedCount > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={handleResetJournal}
                          className="gap-1 rounded-full text-micro text-muted-foreground hover:text-foreground shrink-0"
                        >
                          <RotateCcwIcon className="size-3" />
                          <span>{isVi ? "Xóa nháp" : "Clear"}</span>
                        </Button>
                      )}
                    </Frame.Footer>
                  </Frame>
                </div>
              </div>
            )}
          </div>
        </div>
      </Sheet.Content>
    </Sheet>
  );
}
