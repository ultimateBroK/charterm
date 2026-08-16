"use client";

import { useEffect, useRef, useState, memo } from "react";
import mermaid from "mermaid";
import { CheckIcon, CopyIcon, LayersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

let mermaidInitialized = false;

type MermaidDiagramProps = {
  chart: string;
  title?: string;
  description?: string;
};

export const MermaidDiagram = memo(function MermaidDiagram({
  chart,
  title,
  description,
}: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2, 9)}`);
  const [svgContent, setSvgContent] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!mermaidInitialized) {
      mermaid.initialize({
        startOnLoad: false,
        theme: "dark",
        themeVariables: {
          darkMode: true,
          background: "#09090b",
          primaryColor: "#f59e0b",
          primaryTextColor: "#f4f4f5",
          primaryBorderColor: "#f59e0b",
          lineColor: "#10b981",
          secondaryColor: "#10b981",
          tertiaryColor: "#3b82f6",
          fontFamily: "var(--font-mono), monospace",
          fontSize: "12px",
        },
        securityLevel: "loose",
        suppressErrorRendering: true,
        flowchart: {
          curve: "basis",
          htmlLabels: true,
          useMaxWidth: true,
        },
      });
      mermaidInitialized = true;
    }

    let isCancelled = false;

    async function renderChart() {
      try {
        setError(null);
        const { svg } = await mermaid.render(idRef.current, chart.trim());
        if (!isCancelled) {
          setSvgContent(svg);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setError("Lỗi render sơ đồ Mermaid: " + (err instanceof Error ? err.message : String(err)));
        }
      }
    }

    renderChart();

    return () => {
      isCancelled = true;
    };
  }, [chart]);

  const copySource = () => {
    navigator.clipboard.writeText(chart.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-card/90 overflow-hidden shadow-md space-y-3 p-4 sm:p-5">
      {title && (
        <div className="flex items-center justify-between border-b border-border/40 pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <LayersIcon className="size-4" />
            </span>
            <span className="text-xs sm:text-sm font-bold text-foreground font-mono">
              {title}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={copySource}
            className="h-7 text-[11px] font-mono gap-1 text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <>
                <CheckIcon className="size-3 text-emerald-500" />
                <span className="text-emerald-500">Đã chép mã</span>
              </>
            ) : (
              <>
                <CopyIcon className="size-3" />
                <span>Sao chép mã Mermaid</span>
              </>
            )}
          </Button>
        </div>
      )}

      {error ? (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-mono">
          {error}
        </div>
      ) : svgContent ? (
        <div
          ref={containerRef}
          className="w-full flex justify-center overflow-x-auto py-2 [&_svg]:max-w-full [&_svg]:h-auto text-foreground"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      ) : (
        <div className="py-8 text-center text-xs text-muted-foreground font-mono animate-pulse">
          Đang kết xuất sơ đồ Mermaid...
        </div>
      )}

      {description && (
        <p className="text-[11px] text-muted-foreground leading-relaxed pt-1 border-t border-border/30">
          💡 {description}
        </p>
      )}
    </div>
  );
});
