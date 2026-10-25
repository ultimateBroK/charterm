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
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  const [loading, setLoading] = useState(false);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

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

  if (!trade) return null;

  const isClosed = "closePrice" in trade;
  const isProfit = trade.profit >= 0;
  const currentOrClosePrice = isClosed ? trade.closePrice : (trade as Mt5Position).currentPrice;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[96vw] max-w-[1280px] sm:max-w-[1280px] md:max-w-[1280px] lg:max-w-[1280px] max-h-[92vh] overflow-y-auto bg-card/95 border-border/80 text-foreground p-0 shadow-2xl backdrop-blur-2xl">
        <DialogHeader className="p-5 pb-3 border-b border-border/60 flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider",
                trade.type === "BUY"
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                  : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
              )}
            >
              {trade.type} {trade.volume} Lot
            </div>
            <DialogTitle className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <span>{trade.symbol}</span>
              <span className="text-xs font-mono font-normal text-muted-foreground">#{trade.ticket}</span>
            </DialogTitle>
            <span
              className={cn(
                "text-xs px-2 py-0.5 rounded-full font-medium",
                isClosed
                  ? "bg-muted text-muted-foreground border border-border/60"
                  : "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 animate-pulse"
              )}
            >
              {isClosed ? "Đã đóng" : "Đang mở"}
            </span>
          </div>

          <div className="flex items-center gap-4 text-right pr-12">
            <div>
              <div className="text-[10px] uppercase font-mono text-muted-foreground">Lợi nhuận ròng</div>
              <div
                className={cn(
                  "text-lg font-mono font-bold leading-tight",
                  isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                )}
              >
                {isProfit ? "+" : ""}
                {trade.profit.toFixed(2)} USD
              </div>
            </div>
            {saveStatus && (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/30">
                <CheckIcon className="w-3 h-3" /> {saveStatus === "saving" ? "Đang lưu..." : "Đã lưu"}
              </span>
            )}
          </div>
        </DialogHeader>

        <div className="p-5 pb-8 space-y-6">
          {/* M30 Captured Chart Section */}
          <div className="relative rounded-xl border border-border/70 bg-card/40 dark:bg-zinc-950 overflow-hidden shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border/60 bg-muted/40">
              <div className="flex items-center gap-2">
                <BarChart3Icon className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
                  Biểu Đồ Khung M30 (Captured View)
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono border border-border/40">
                  M30
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={fetchChart}
                  disabled={loading}
                  className="h-7 px-2.5 text-xs bg-card hover:bg-muted/60 border-border/60 text-foreground"
                >
                  <RefreshCwIcon className={cn("w-3 h-3 mr-1", loading && "animate-spin")} />
                  Làm mới
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopySvg}
                  disabled={!svgContent || loading}
                  className="h-7 px-2.5 text-xs bg-card hover:bg-muted/60 border-border/60 text-foreground"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="w-3 h-3 mr-1 text-emerald-500 dark:text-emerald-400" />
                      Đã copy
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3 h-3 mr-1" />
                      Copy SVG
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  onClick={handleDownloadPng}
                  disabled={loading || downloading}
                  className="h-7 px-3 text-xs bg-amber-500 hover:bg-amber-400 text-black font-semibold shadow-xs"
                >
                  <DownloadIcon className={cn("w-3 h-3 mr-1", downloading && "animate-bounce")} />
                  {downloading ? "Đang xuất..." : "Tải PNG (1600x900)"}
                </Button>
              </div>
            </div>

            {/* SVG Render Container */}
            <div className="w-full min-h-[340px] max-h-[580px] flex items-center justify-center bg-black relative overflow-hidden">
              {loading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 backdrop-blur-sm">
                  <RefreshCwIcon className="w-8 h-8 animate-spin text-amber-400 mb-2" />
                  <span className="text-xs font-mono text-zinc-400">Đang tạo biểu đồ M30 & định vị nến...</span>
                </div>
              )}

              {error && !loading && (
                <div className="text-center p-6 space-y-2">
                  <div className="text-rose-400 text-sm font-semibold">{error}</div>
                  <Button size="sm" variant="outline" onClick={fetchChart} className="border-zinc-700">
                    Thử lại
                  </Button>
                </div>
              )}

              {svgContent && !loading && (
                <div
                  className="w-full h-auto flex items-center justify-center p-1 select-none [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-[560px] [&>svg]:block [&>svg]:object-contain"
                  dangerouslySetInnerHTML={{ __html: svgContent }}
                />
              )}
            </div>
          </div>

          {/* Trade Execution Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30 dark:bg-card/40">
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Giá Vào (Entry)</span>
              <span className="text-sm font-mono font-bold text-foreground">{trade.openPrice}</span>
            </div>
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30 dark:bg-card/40">
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">
                {isClosed ? "Giá Thoát (Exit)" : "Giá Hiện Tại"}
              </span>
              <span className="text-sm font-mono font-bold text-foreground">
                {currentOrClosePrice ?? "-"}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30 dark:bg-card/40">
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Stop Loss (SL)</span>
              <span className="text-sm font-mono font-semibold text-rose-500 dark:text-rose-400">
                {trade.sl && trade.sl > 0 ? trade.sl : "Không đặt"}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30 dark:bg-card/40">
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Take Profit (TP)</span>
              <span className="text-sm font-mono font-semibold text-emerald-500 dark:text-emerald-400">
                {trade.tp && trade.tp > 0 ? trade.tp : "Không đặt"}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30 dark:bg-card/40">
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Số Pips Đạt Được</span>
              <span
                className={cn(
                  "text-sm font-mono font-bold",
                  stats?.pips >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                )}
              >
                {stats?.pips !== undefined ? `${stats.pips > 0 ? "+" : ""}${stats.pips} pips` : "-"}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border/60 bg-muted/30 dark:bg-card/40">
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Thời Lượng Giữ</span>
              <span className="text-sm font-mono font-medium text-foreground">
                {stats?.duration || "-"}
              </span>
            </div>
          </div>

          {/* Reflection Section: SMC/ICT Setup Tags, Grades, Emotions & Notes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-border/60">
            {/* Left column: Setup Tags & Classification */}
            <div className="md:col-span-1 space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                  <TagIcon className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                  <span>SMC / ICT Setup Tags</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_SMC_TAGS.map((t) => {
                    const active = tags.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleTag(t)}
                        className={cn(
                          "text-[11px] px-2 py-1 rounded transition-all font-mono cursor-pointer",
                          active
                            ? "bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40 shadow-xs font-semibold"
                            : "bg-muted/50 hover:bg-muted text-muted-foreground border border-border/50"
                        )}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>

                {/* Custom tag input */}
                <div className="flex items-center gap-1.5 mt-2.5">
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
                    placeholder="Thêm tag tùy chỉnh..."
                    className="flex-1 h-7 px-2 text-xs bg-background border border-border/60 rounded text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-amber-500/60"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={addCustomTag}
                    className="h-7 px-2 text-xs border-border/60 hover:bg-muted text-foreground"
                  >
                    <PlusIcon className="w-3 h-3" />
                  </Button>
                </div>
              </div>

              {/* Execution Grade */}
              <div>
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                  <AwardIcon className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  <span>Đánh Giá Thực Thi (Grade)</span>
                </label>
                <div className="flex gap-1.5">
                  {(["A+", "A", "B", "C", "D"] as TradeJournalGrade[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => selectGrade(g)}
                      className={cn(
                        "flex-1 py-1 text-xs font-bold font-mono rounded border transition-all text-center cursor-pointer",
                        grade === g
                          ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/50 shadow-xs"
                          : "bg-muted/50 text-muted-foreground border-border/50 hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Emotion / Discipline */}
              <div>
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                  <HeartIcon className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                  <span>Trạng Thái Tâm Lý (Emotion)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_EMOTIONS.map((emo) => {
                    const active = emotion === emo.id;
                    return (
                      <button
                        key={emo.id}
                        type="button"
                        onClick={() => selectEmotion(emo.id)}
                        className={cn(
                          "text-[11px] px-2 py-1 rounded transition-all cursor-pointer",
                          active
                            ? "bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/40 shadow-xs font-semibold"
                            : "bg-muted/50 text-muted-foreground border border-border/50 hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {emo.labelVi}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right column: Reflection Notes & Key Takeaways */}
            <div className="md:col-span-2 space-y-2">
              <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <FileTextIcon className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
                  <span>Ghi Chú Phản Tư & Bài Học Kinh Nghiệm (Reflections)</span>
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">Tự động lưu theo ticket</span>
              </label>

              <textarea
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                placeholder="Ghi chép lý do vào lệnh: bối cảnh M30/H1, thanh khoản quét ở đâu, phản ứng Order Block thế nào? Có tuân thủ kỷ luật không? Bài học cần rút ra cho lệnh tiếp theo..."
                rows={8}
                className="w-full p-3 text-xs font-mono bg-background border border-border/60 rounded-lg text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-amber-500/60 leading-relaxed resize-none shadow-inner"
              />

              <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1 pt-1">
                <span>Mẹo: Ghi chú trung thực về cảm xúc và lý do cắt lỗ/chốt lời giúp cải thiện R:R vượt bậc.</span>
                <span className="font-mono">{notes.length} ký tự</span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
