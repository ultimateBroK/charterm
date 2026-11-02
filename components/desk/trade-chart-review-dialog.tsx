"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  getJournalEntries,
  saveJournalEntry,
  COMMON_SMC_TAGS,
  COMMON_EMOTIONS,
  type TradeJournalEntry,
  type TradeJournalGrade,
  type TradeJournalEmotion,
} from "@/lib/desk/trade-journal-storage";
import {
  DownloadIcon,
  CopyIcon,
  CheckIcon,
  TagIcon,
  AwardIcon,
  HeartIcon,
  ClockIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  FileTextIcon,
  RefreshCwIcon,
  PlusIcon,
  XIcon,
  BarChart3Icon,
  Maximize2Icon,
  Minimize2Icon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatTradeDuration } from "@/lib/telegram/formatters";
import { cn } from "@/lib/utils";
import { SvgReplayViewer } from "@/components/trading/dialogs/svg-replay-viewer";
import { MetricBadgeStrip } from "@/components/trading/dialogs/metric-badge-strip";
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
      { key: "Liquidity Sweep", label: "Liq Sweep", desc: "Liquidity Sweep" },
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
      { key: "London Killzone", label: "London KZ", desc: "London Killzone (02:00-05:00 NY)" },
      { key: "New York Killzone", label: "NY KZ", desc: "New York Killzone (07:00-10:00 NY)" },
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
      { key: "Mean Reversion", label: "Reversion", desc: "Mean Reversion / Pullback" },
      { key: "News Volatility", label: "News Vol", desc: "High-Impact News Spike" },
    ],
  },
] as const;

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

  const [loading, setLoading] = useState(false);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [isFullscreenChart, setIsFullscreenChart] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chart" | "journal">("chart");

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
  const [customTagInput, setCustomTagInput] = useState("");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | null>(null);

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
    setSaveStatus(null);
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
      });
      if (closeTime) {
        params.set("closeTime", closeTime);
      }

      const res = await fetch(`/api/mt5/trade-chart?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to generate chart`);
      }
      const data = await res.json();
      if (!data.success || !data.svg) {
        throw new Error(data.error || "Failed to generate SVG chart");
      }
      setSvgContent(data.svg);
      setStats(data.stats);
    } catch (err: any) {
      setError(err?.message || "Lỗi tải biểu đồ M30");
    } finally {
      setLoading(false);
    }
  }, [trade]);

  useEffect(() => {
    if (open && trade) {
      fetchChart();
    } else {
      setSvgContent(null);
      setStats(null);
      setError(null);
    }
  }, [open, trade, fetchChart]);

  // Handle auto-saving reflection entry
  const persistChanges = useCallback(
    (newTags: string[], newGrade?: TradeJournalGrade, newEmotion?: TradeJournalEmotion, newNotes?: string) => {
      if (!trade) return;
      setSaveStatus("saving");
      const updated = saveJournalEntry(trade.ticket, {
        tags: newTags,
        grade: newGrade,
        emotion: newEmotion,
        notes: newNotes,
      });
      if (onTradeUpdated) {
        onTradeUpdated(trade.ticket, updated);
      }
      setTimeout(() => setSaveStatus("saved"), 300);
      setTimeout(() => setSaveStatus(null), 2500);
    },
    [trade, onTradeUpdated]
  );

  const toggleTag = (tag: string) => {
    const nextTags = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
    setTags(nextTags);
    persistChanges(nextTags, grade, emotion, notes);
  };

  const addCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (!trimmed || tags.includes(trimmed)) return;
    const nextTags = [...tags, trimmed];
    setTags(nextTags);
    setCustomTagInput("");
    persistChanges(nextTags, grade, emotion, notes);
  };

  const selectGrade = (g: TradeJournalGrade) => {
    const next = grade === g ? undefined : g;
    setGrade(next);
    persistChanges(tags, next, emotion, notes);
  };

  const selectEmotion = (e: TradeJournalEmotion) => {
    const next = emotion === e ? undefined : e;
    setEmotion(next);
    persistChanges(tags, grade, next, notes);
  };

  const handleNotesChange = (val: string) => {
    setNotes(val);
    persistChanges(tags, grade, emotion, val);
  };

  // Copy SVG to clipboard
  const handleCopySvg = async () => {
    if (!svgContent) return;
    try {
      await navigator.clipboard.writeText(svgContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  // Download high-resolution PNG
  const handleDownloadPng = async () => {
    if (!trade) return;
    setDownloading(true);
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
      });
      if (closeTime) params.set("closeTime", closeTime);

      const res = await fetch(`/api/mt5/trade-chart?${params.toString()}`);
      if (!res.ok) throw new Error("Tải ảnh PNG thất bại");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${trade.symbol}-ticket-${trade.ticket}-m30.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err?.message || "Không thể tải ảnh PNG");
    } finally {
      setDownloading(false);
    }
  };

  const isClosed = trade ? "closePrice" in trade : false;
  const isProfit = trade ? trade.profit >= 0 : false;
  const currentOrClosePrice = trade
    ? (isClosed ? (trade as Mt5HistoryTrade).closePrice : (trade as Mt5Position).currentPrice)
    : 0;

  const durationStr = useMemo(() => {
    if (!trade) return "-";
    return (
      formatTradeDuration(
        trade.openTime,
        isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined,
        isVi
      ) ||
      stats?.duration ||
      "-"
    );
  }, [trade, isClosed, isVi, stats?.duration]);

  if (!trade) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "w-[96vw] max-w-[96vw] sm:max-w-[96vw] md:max-w-[96vw] lg:max-w-[96vw] xl:max-w-[96vw] 2xl:max-w-[1720px] bg-background/98 dark:bg-black/98 border-border/80 text-foreground p-0 shadow-2xl backdrop-blur-2xl transition-all duration-300 flex flex-col overflow-hidden",
          isFullscreenChart
            ? "max-w-[98vw] sm:max-w-[98vw] md:max-w-[98vw] lg:max-w-[98vw] xl:max-w-[98vw] h-[95vh] max-h-[96vh]"
            : "h-[92vh] max-h-[94vh]"
        )}
      >
        <DialogHeader className="p-3.5 sm:p-4 pb-2 sm:pb-2.5 border-b border-border/60 shrink-0 flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <DirectionBadge type={trade.type} size="sm" />
            <VolumeDisplay volume={trade.volume} unit="Lot" size="sm" className="font-semibold text-muted-foreground" />
            <DialogTitle className="text-lg sm:text-xl font-bold tracking-tight text-foreground flex items-center gap-2 truncate">
              <span>{trade.symbol}</span>
              <span className="text-xs font-mono font-normal text-muted-foreground">#{trade.ticket}</span>
            </DialogTitle>
            <span
              className={cn(
                "text-xs px-2 py-0.5 rounded-full font-medium border shrink-0",
                isClosed
                  ? "bg-muted text-muted-foreground border-border/60"
                  : "bg-info/15 text-info border-info/30 animate-pulse"
              )}
            >
              {isClosed ? (isVi ? "Đã đóng" : "Closed") : (isVi ? "Đang mở" : "Open")}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-right pr-10 sm:pr-12 shrink-0">
            <div>
              <div className="text-[10px] uppercase font-mono text-muted-foreground">
                {isVi ? "Lợi nhuận ròng" : "Net Realized PnL"}
              </div>
              <PnlDisplay value={trade.profit} size="md" />
            </div>
            {saveStatus && (
              <span className="hidden sm:inline-flex text-xs font-medium text-bull items-center gap-1 bg-bull/10 px-2 py-1 rounded border border-bull/30">
                <CheckIcon className="w-3 h-3" />{" "}
                {saveStatus === "saving" ? (isVi ? "Đang lưu..." : "Saving...") : (isVi ? "Đã lưu" : "Saved")}
              </span>
            )}
          </div>
        </DialogHeader>

        {/* Mobile Tab Switcher (Visible only on < lg screens) */}
        {!isFullscreenChart && (
          <div className="lg:hidden flex items-center border-b border-border/40 bg-muted/20 px-3 py-1.5 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileTab("chart")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                mobileTab === "chart"
                  ? "bg-primary/15 text-primary border border-primary/40 shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
              )}
            >
              <BarChart3Icon className="w-3.5 h-3.5" />
              <span>{isVi ? "Biểu Đồ & Chỉ Số" : "Chart & Metrics"}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("journal")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                mobileTab === "journal"
                  ? "bg-primary/15 text-primary border border-primary/40 shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
              )}
            >
              <FileTextIcon className="w-3.5 h-3.5" />
              <span>{isVi ? "Nhật Ký & Phản Tư" : "Journal & Reflection"}</span>
              {(tags.length > 0 || grade || notes.length > 0) && (
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              )}
            </button>
          </div>
        )}

        {/* Main Dialog Body */}
        <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-hidden flex flex-col">
          {isFullscreenChart ? (
            /* Full Frame Chart View */
            <SvgReplayViewer
              svgContent={svgContent}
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
            /* Split Workstation Layout on Desktop (lg:) / Tabbed on Mobile */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full min-h-0">
              {/* Left Column: M30 Candlestick Chart + Key Execution Metrics */}
              <div
                className={cn(
                  "lg:col-span-7 xl:col-span-7 2xl:col-span-8 flex flex-col gap-2.5 min-h-0 h-full",
                  mobileTab !== "chart" && "hidden lg:flex"
                )}
              >
                {/* Chart Box */}
                <div className="flex-1 min-h-[260px] flex flex-col">
                  <SvgReplayViewer
                    svgContent={svgContent}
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

                {/* Trade Execution Metrics: Compact single row of 6 cards */}
                <MetricBadgeStrip
                  columns={6}
                  className="sm:grid-cols-6 shrink-0"
                  metrics={[
                    {
                      id: "entry",
                      label: isVi ? "Giá Vào (Entry)" : "Entry Price",
                      value: trade.openPrice,
                    },
                    {
                      id: "exit",
                      label: isClosed ? (isVi ? "Giá Thoát" : "Exit Price") : (isVi ? "Giá Hiện Tại" : "Current Price"),
                      value: currentOrClosePrice ?? "-",
                    },
                    {
                      id: "sl",
                      label: "Stop Loss (SL)",
                      value: trade.sl && trade.sl > 0 ? trade.sl : (isVi ? "Không đặt" : "None"),
                      tone: "bear",
                    },
                    {
                      id: "tp",
                      label: "Take Profit (TP)",
                      value: trade.tp && trade.tp > 0 ? trade.tp : (isVi ? "Không đặt" : "None"),
                      tone: "bull",
                    },
                    {
                      id: "pips",
                      label: isVi ? "Pips Đạt Được" : "Pips Captured",
                      value: stats?.pips !== undefined ? `${stats.pips > 0 ? "+" : ""}${stats.pips} pips` : "-",
                      tone: stats?.pips >= 0 ? "bull" : "bear",
                    },
                    {
                      id: "duration",
                      label: isVi ? "Thời Lượng Giữ" : "Holding Duration",
                      value: durationStr,
                    },
                  ]}
                />
              </div>

              {/* Right Column: Trade Journal & Reflection Form */}
              <div
                className={cn(
                  "lg:col-span-5 xl:col-span-5 2xl:col-span-4 flex flex-col min-h-0 h-full",
                  mobileTab !== "journal" && "hidden lg:flex"
                )}
              >
                <div className="glass-surface rounded-2xl border border-border/40 p-3 sm:p-3.5 flex flex-col h-full min-h-0 shadow-[var(--glass-hairline-specular)] space-y-2.5 overflow-hidden">
                  {/* Journal Header */}
                  <div className="flex items-center justify-between pb-1.5 border-b border-border/40 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <FileTextIcon className="w-3.5 h-3.5 text-info" />
                      <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                        {isVi ? "Nhật Ký & Đánh Giá Lệnh" : "Trade Journal & Reflection"}
                      </span>
                    </div>
                    {saveStatus && (
                      <span className="text-[10px] font-medium text-bull flex items-center gap-1 bg-bull/10 px-2 py-0.5 rounded-full border border-bull/30">
                        <CheckIcon className="w-2.5 h-2.5" />
                        {saveStatus === "saving" ? (isVi ? "Đang lưu..." : "Saving...") : (isVi ? "Đã lưu" : "Saved")}
                      </span>
                    )}
                  </div>

                  {/* Setup Tags - Structured Categorized Grid */}
                  <div className="space-y-2 shrink-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                        <TagIcon className="w-3.5 h-3.5 text-primary" />
                        <span>SMC / ICT Setup Tags</span>
                      </span>
                      {tags.length > 0 && (
                        <span className="text-[10px] font-mono text-primary font-medium bg-primary/10 px-2 py-0.5 rounded-full border border-primary/30">
                          {tags.length} {isVi ? "đã chọn" : "selected"}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {SMC_TAG_CATEGORIES.map((group) => (
                        <div key={group.id} className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-1 rounded-md border shrink-0 w-14 text-center select-none",
                              group.color === "cyan" && "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
                              group.color === "amber" && "bg-amber-500/10 text-amber-400 border-amber-500/30",
                              group.color === "emerald" && "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            )}
                          >
                            {group.badge}
                          </span>
                          <div className="grid grid-cols-4 gap-1 flex-1">
                            {group.tags.map((t) => {
                              const active = tags.includes(t.key);
                              return (
                                <button
                                  key={t.key}
                                  type="button"
                                  onClick={() => toggleTag(t.key)}
                                  title={t.desc}
                                  className={cn(
                                    "text-[10.5px] py-1 px-1 rounded-md transition-all font-mono text-center truncate border cursor-pointer select-none",
                                    active
                                      ? group.color === "cyan"
                                        ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-xs font-semibold"
                                        : group.color === "amber"
                                        ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-xs font-semibold"
                                        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-xs font-semibold"
                                      : "bg-muted/30 hover:bg-muted/60 text-muted-foreground border-border/40 hover:text-foreground"
                                  )}
                                >
                                  {t.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Custom Tags Display & Quick Add Input */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {tags
                        .filter((t) => !COMMON_SMC_TAGS.includes(t as any))
                        .map((customTag) => (
                          <span
                            key={customTag}
                            className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-primary/15 text-primary border border-primary/40 font-mono shadow-xs"
                          >
                            <span>#{customTag}</span>
                            <button
                              type="button"
                              onClick={() => toggleTag(customTag)}
                              className="hover:text-rose-400 cursor-pointer p-0.5"
                              title={isVi ? "Xóa tag" : "Remove tag"}
                            >
                              <XIcon className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      <div className="flex items-center gap-1 flex-1 min-w-[130px]">
                        <input
                          type="text"
                          value={customTagInput}
                          onChange={(e) => setCustomTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomTag();
                            }
                          }}
                          placeholder={isVi ? "Thêm tag tùy chỉnh... (Enter)" : "Add custom tag... (Enter)"}
                          className="h-6 px-2 text-[10.5px] bg-background border border-border/50 rounded flex-1 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 font-mono"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={addCustomTag}
                          disabled={!customTagInput.trim()}
                          className="h-6 px-2 text-[10px] border-border/50 hover:bg-muted text-foreground cursor-pointer shrink-0"
                        >
                          <PlusIcon className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Execution Grade & Psychological State: 2 Distinct Aligned Rows */}
                  <div className="space-y-2 shrink-0 pt-1.5 border-t border-border/40">
                    {/* Row 1: Execution Grade */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-foreground flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <AwardIcon className="w-3.5 h-3.5 text-bull" />
                          <span>{isVi ? "Đánh Giá Thực Thi (Grade)" : "Execution Grade"}</span>
                        </span>
                        {grade && (
                          <span className="text-[10px] font-mono font-bold text-bull bg-bull/10 px-1.5 py-0.2 rounded border border-bull/30">
                            {grade}
                          </span>
                        )}
                      </label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {(["A+", "A", "B", "C", "D"] as TradeJournalGrade[]).map((g) => {
                          const isA = g === "A+" || g === "A";
                          const isB = g === "B";
                          const isC = g === "C";
                          const active = grade === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => selectGrade(g)}
                              className={cn(
                                "py-1 text-[11px] font-bold font-mono rounded-md border transition-all text-center cursor-pointer select-none",
                                active
                                  ? isA
                                    ? "bg-bull/20 text-bull border-bull/60 shadow-xs font-bold"
                                    : isB
                                    ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/60 shadow-xs font-bold"
                                    : isC
                                    ? "bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-xs font-bold"
                                    : "bg-bear/20 text-bear border-bear/60 shadow-xs font-bold"
                                  : "bg-muted/30 hover:bg-muted/60 text-muted-foreground border-border/40 hover:text-foreground"
                              )}
                            >
                              {g}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 2: Psychological State */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-foreground flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <HeartIcon className="w-3.5 h-3.5 text-bear" />
                          <span>{isVi ? "Trạng Thái Tâm Lý (Psychological State)" : "Psychological State"}</span>
                        </span>
                        {emotion && (
                          <span className="text-[10px] font-mono text-muted-foreground">
                            {COMMON_EMOTIONS.find((e) => e.id === emotion)?.[isVi ? "labelVi" : "labelEn"]}
                          </span>
                        )}
                      </label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                        {COMMON_EMOTIONS.map((emo) => {
                          const active = emotion === emo.id;
                          return (
                            <button
                              key={emo.id}
                              type="button"
                              onClick={() => selectEmotion(emo.id)}
                              className={cn(
                                "text-[10px] py-1 px-1 rounded-md transition-all font-mono text-center truncate border cursor-pointer select-none",
                                active
                                  ? emo.color === "emerald"
                                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-xs font-semibold"
                                    : emo.color === "cyan"
                                    ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-xs font-semibold"
                                    : emo.color === "amber"
                                    ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-xs font-semibold"
                                    : emo.color === "orange"
                                    ? "bg-orange-500/20 text-orange-300 border-orange-500/50 shadow-xs font-semibold"
                                    : emo.color === "yellow"
                                    ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/50 shadow-xs font-semibold"
                                    : "bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-xs font-semibold"
                                  : "bg-muted/30 hover:bg-muted/60 text-muted-foreground border-border/40 hover:text-foreground"
                              )}
                            >
                              {isVi ? emo.labelVi : emo.labelEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Reflection Notes: Fills remaining height */}
                  <div className="flex-1 min-h-[110px] flex flex-col space-y-1 pt-1 border-t border-border/40">
                    <label className="text-[11px] font-semibold text-foreground flex items-center justify-between shrink-0">
                      <span className="flex items-center gap-1">
                        <FileTextIcon className="w-3 h-3 text-info" />
                        <span>{isVi ? "Ghi Chú Phản Tư & Bài Học" : "Reflections & Lessons"}</span>
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {notes.length} {isVi ? "ký tự" : "chars"}
                      </span>
                    </label>

                    <textarea
                      value={notes}
                      onChange={(e) => handleNotesChange(e.target.value)}
                      placeholder={
                        isVi
                          ? "Ghi chép lý do vào lệnh: bối cảnh M30/H1, thanh khoản quét ở đâu, phản ứng Order Block thế nào? Có tuân thủ kỷ luật không? Bài học cần rút ra cho lệnh tiếp theo..."
                          : "Record execution rationale: M30/H1 context, liquidity sweeps, Order Block reactions. Was discipline maintained? Key lessons for next trade..."
                      }
                      className="w-full flex-1 min-h-[80px] p-2.5 text-xs font-mono bg-background border border-border/60 rounded-lg text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/60 leading-relaxed resize-none shadow-inner"
                    />

                    <div className="flex items-center justify-between text-[10px] text-muted-foreground px-0.5 pt-0.5 shrink-0">
                      <span className="truncate pr-2">
                        {isVi
                          ? "Tự động lưu theo ticket"
                          : "Auto-saved by ticket"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
