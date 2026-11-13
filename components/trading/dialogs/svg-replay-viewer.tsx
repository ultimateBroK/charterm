"use client";

import * as React from "react";
import {
  Maximize2,
  Minimize2,
  RefreshCw,
  Copy,
  Check,
  Download,
  AlertTriangle,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

export interface SvgReplayViewerProps {
  svgContent: string | null;
  loading: boolean;
  error?: string | null;
  onReload?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  ticket?: number;
  symbol?: string;
  barSource?: string;
  onDownloadPng?: () => Promise<void> | void;
  title?: string;
  className?: string;
}

export function SvgReplayViewer({
  svgContent,
  loading,
  error,
  onReload,
  isFullscreen = false,
  onToggleFullscreen,
  ticket,
  symbol,
  barSource,
  onDownloadPng,
  title = "M30 Candlestick Review (Captured View)",
  className,
}: SvgReplayViewerProps) {
  const [copied, setCopied] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  const handleCopySvg = async () => {
    if (!svgContent) return;
    try {
      await navigator.clipboard.writeText(svgContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback if clipboard fails
    }
  };

  const defaultDownloadPng = async () => {
    if (!ticket) return;
    setDownloading(true);
    try {
      if (onDownloadPng) {
        await onDownloadPng();
      } else {
        const res = await fetch(`/api/mt5/trade-chart?ticket=${ticket}&format=png`);
        if (!res.ok) throw new Error("Failed to download PNG chart");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${symbol ?? "trade"}-ticket-${ticket}-m30.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      data-slot="svg-replay-viewer"
      className={cn(
        "glass-surface relative rounded-2xl border border-border/40 overflow-hidden shadow-[var(--glass-hairline-specular)] h-full flex flex-col",
        className,
      )}
    >
      {/* Viewer Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-border/40 bg-muted/40 shrink-0">
        <div className="flex items-center gap-2">
          <BarChart3 className="size-4 text-primary shrink-0" />
          <span className="text-xs font-semibold text-foreground uppercase tracking-wide truncate">
            {title}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono border border-border/40 shrink-0">
            M30
          </span>
          {barSource && (
            <span
              className={cn(
                "text-[9px] px-1.5 py-0.5 rounded font-mono uppercase tracking-wider shrink-0",
                barSource === "mt5_native_history"
                  ? "bg-bull/15 text-bull border border-bull/30"
                  : "bg-primary/15 text-primary border border-primary/30",
              )}
            >
              {barSource === "mt5_native_history" ? "MT5 Direct" : barSource}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {onToggleFullscreen && (
            <Button
              size="sm"
              variant="outline"
              onClick={onToggleFullscreen}
              className="h-7 px-2 text-xs bg-muted/40 hover:bg-muted/70 border-border/60 text-foreground shadow-xs cursor-pointer"
              title={isFullscreen ? "Minimize View (Esc)" : "Full Frame View"}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="size-3.5 mr-1" />
                  <span className="hidden sm:inline">Thu nhỏ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="size-3.5 mr-1" />
                  <span className="hidden sm:inline">Phóng to</span>
                </>
              )}
            </Button>
          )}

          {onReload && (
            <Button
              size="sm"
              variant="outline"
              onClick={onReload}
              disabled={loading}
              className="h-7 px-2 text-xs bg-muted/40 hover:bg-muted/70 border-border/60 text-foreground shadow-xs cursor-pointer"
              title="Tải lại biểu đồ M30"
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={handleCopySvg}
            disabled={!svgContent || loading}
            className="h-7 px-2.5 text-xs bg-muted/40 hover:bg-muted/70 border-border/60 text-foreground shadow-xs cursor-pointer"
            title="Sao chép mã vector SVG"
          >
            {copied ? (
              <>
                <Check className="size-3.5 mr-1 text-bull" />
                <span className="text-bull">Đã chép</span>
              </>
            ) : (
              <>
                <Copy className="size-3.5 mr-1" />
                <span>Sao chép SVG</span>
              </>
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={defaultDownloadPng}
            disabled={!svgContent || loading || downloading}
            className="h-7 px-2.5 text-xs bg-muted/40 hover:bg-muted/70 border-border/60 text-foreground shadow-xs cursor-pointer"
            title="Tải ảnh PNG độ phân giải cao"
          >
            <Download className={cn("size-3.5 mr-1", downloading && "animate-bounce")} />
            <span>{downloading ? "Đang tải..." : "Tải PNG"}</span>
          </Button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 min-h-0 bg-black/95 relative flex items-center justify-center p-2 sm:p-4 overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center gap-3 text-muted-foreground select-none">
            <RefreshCw className="size-8 animate-spin text-primary" />
            <div className="text-xs font-mono tracking-wide">
              Đang tổng hợp dữ liệu nến M30 & replay lệnh...
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-6 text-center max-w-md select-none">
            <div className="size-12 rounded-xl bg-destructive/15 text-destructive flex items-center justify-center border border-destructive/30">
              <AlertTriangle className="size-6" />
            </div>
            <div className="text-sm font-semibold text-foreground">
              Không thể dựng biểu đồ M30
            </div>
            <div className="text-xs font-mono text-muted-foreground">{error}</div>
            {onReload && (
              <Button
                size="sm"
                variant="outline"
                onClick={onReload}
                className="mt-2 text-xs cursor-pointer"
              >
                <RefreshCw className="size-3.5 mr-1.5" />
                Thử lại
              </Button>
            )}
          </div>
        ) : svgContent ? (
          <div
            className="w-full h-full [&>svg]:w-full [&>svg]:h-full select-none flex items-center justify-center drop-shadow-md"
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        ) : (
          <div className="text-xs font-mono text-muted-foreground">
            Chưa có dữ liệu biểu đồ.
          </div>
        )}
      </div>
    </div>
  );
}
