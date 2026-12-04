"use client";

import { useEffect, useState } from "react";
import { CheckIcon, Code2Icon, CopyIcon, DownloadIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Spinner } from "@/components/panelui/spinner";
import { Tabs } from "@/components/panelui/tabs";
import type { AlgoStrategySpec } from "@/lib/algo/types";

interface AlgoExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spec: AlgoStrategySpec | null;
  isVi: boolean;
}

export function AlgoExportDialog({
  open,
  onOpenChange,
  spec,
  isVi,
}: AlgoExportDialogProps) {
  const [activeTab, setActiveTab] = useState<"pine" | "mql5">("pine");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pineCode, setPineCode] = useState("");
  const [mql5Code, setMql5Code] = useState("");
  const [fileNames, setFileNames] = useState<{ pine: string; mql5: string }>({
    pine: "strategy.pine",
    mql5: "AlgoLab_EA.mq5",
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !spec) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setCopied(false);

    fetch("/api/desk/algo/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spec }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Export failed");
        }
        if (!cancelled) {
          setPineCode(data.pineScriptV6 || "");
          setMql5Code(data.mql5Ea || "");
          if (data.fileNames) setFileNames(data.fileNames);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Export failed");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, spec]);

  const currentCode = activeTab === "pine" ? pineCode : mql5Code;
  const currentFileName = activeTab === "pine" ? fileNames.pine : fileNames.mql5;

  const handleCopy = async () => {
    if (!currentCode) return;
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  };

  const handleDownload = () => {
    if (!currentCode) return;
    const blob = new Blob([currentCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = currentFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="lg" variant="plain" className="max-w-3xl">
        <Dialog.Header
          title={
            <span className="inline-flex items-center gap-2">
              <Code2Icon className="size-4 text-primary" />
              <span>{isVi ? "Xuất mã nguồn chiến thuật" : "Export Strategy Code"}</span>
              {spec ? (
                <Badge variant="outline" size="sm" className="font-mono">
                  {spec.symbol} · {spec.timeframe.toUpperCase()}
                </Badge>
              ) : null}
            </span>
          }
          description={
            isVi
              ? "Biên dịch đầy đủ rule Pure PA/SMC sang TradingView Pine Script v6 hoặc MetaTrader 5 EA (.mq5)."
              : "Compiles full Pure PA/SMC entry, filter, and exit rules to TradingView Pine Script v6 or MT5 EA (.mq5)."
          }
        />

        <Dialog.Body>
          {error ? (
            <Alert tone="destructive" variant="plain" className="text-xs">
              {error}
            </Alert>
          ) : null}

          <Tabs variant="segmented" value={activeTab} onValueChange={(v) => setActiveTab(v as "pine" | "mql5")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs.List>
                <Tabs.Trigger value="pine">Pine Script v6 (.pine)</Tabs.Trigger>
                <Tabs.Trigger value="mql5">MetaTrader 5 EA (.mq5)</Tabs.Trigger>
              </Tabs.List>

              <div className="flex items-center gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={handleCopy}
                  disabled={loading || !currentCode}
                >
                  {copied ? (
                    <CheckIcon className="size-3.5 text-success" />
                  ) : (
                    <CopyIcon className="size-3.5" />
                  )}
                  <span>{copied ? (isVi ? "Đã chép" : "Copied") : isVi ? "Sao chép" : "Copy"}</span>
                </Button>
                <Button
                  size="xs"
                  variant="default"
                  onClick={handleDownload}
                  disabled={loading || !currentCode}
                >
                  <DownloadIcon className="size-3.5" />
                  <span>{isVi ? "Tải file" : "Download"}</span>
                </Button>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-64 rounded-xl border border-border bg-muted/20">
                <Spinner className="size-5 text-primary" />
              </div>
            ) : (
              <>
                <Tabs.Content value="pine" className="mt-2">
                  <pre className="max-h-[420px] overflow-auto rounded-xl border border-border bg-background p-3 text-[11px] leading-relaxed font-mono text-foreground scrollbar-thin">
                    {pineCode}
                  </pre>
                </Tabs.Content>
                <Tabs.Content value="mql5" className="mt-2">
                  <pre className="max-h-[420px] overflow-auto rounded-xl border border-border bg-background p-3 text-[11px] leading-relaxed font-mono text-foreground scrollbar-thin">
                    {mql5Code}
                  </pre>
                </Tabs.Content>
              </>
            )}
          </Tabs>
        </Dialog.Body>

        <Dialog.Footer>
          <Dialog.Close render={<Button variant="secondary" size="sm" />}>
            {isVi ? "Đóng" : "Close"}
          </Dialog.Close>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
