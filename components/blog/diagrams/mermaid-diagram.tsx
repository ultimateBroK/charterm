"use client";

import { useEffect, useId, useState, memo } from "react";
import { CheckIcon, CopyIcon, LayersIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { useTheme } from "@/components/theme-provider";

let mermaidThemeApplied: "light" | "dark" | null = null;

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
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [svgContent, setSvgContent] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function renderChart() {
      try {
        setError(null);
        const { default: mermaid } = await import("mermaid");
        const targetTheme = isLight ? "light" : "dark";
        if (mermaidThemeApplied !== targetTheme) {
          mermaid.initialize({
            startOnLoad: false,
            theme: isLight ? "default" : "dark",
            themeVariables: isLight
              ? {
                  darkMode: false,
                  background: "#ffffff",
                  primaryColor: "#d1fae5",
                  primaryTextColor: "#0f172a",
                  primaryBorderColor: "#059669",
                  lineColor: "#059669",
                  secondaryColor: "#f1f5f9",
                  tertiaryColor: "#e2e8f0",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: "12px",
                }
              : {
                  darkMode: true,
                  background: "#000000",
                  primaryColor: "#10b981",
                  primaryTextColor: "#f4f4f5",
                  primaryBorderColor: "#10b981",
                  lineColor: "#34d399",
                  secondaryColor: "#18181b",
                  tertiaryColor: "#27272a",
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
          mermaidThemeApplied = targetTheme;
        }
        const renderId = `mermaid-${reactId}-${targetTheme}`;
        const { svg } = await mermaid.render(renderId, chart.trim());
        if (!isCancelled) {
          setSvgContent(svg);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setError(
            "Lỗi render sơ đồ Mermaid: " +
              (err instanceof Error ? err.message : String(err)),
          );
        }
      }
    }

    void renderChart();
    return () => {
      isCancelled = true;
    };
  }, [chart, isLight, reactId]);

  const copySource = () => {
    navigator.clipboard.writeText(chart.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden space-y-3 p-4 sm:p-5">
      {title && (
        <div className="flex items-center justify-between border-b border-border-subtle pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary border border-primary/25">
              <LayersIcon className="size-4" />
            </span>
            <span className="text-xs sm:text-sm font-semibold text-foreground font-mono">
              {title}
            </span>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={copySource}
            className="font-mono text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <>
                <CheckIcon className="size-3 text-bull" />
                <span className="text-bull">Đã chép mã</span>
              </>
            ) : (
              <>
                <CopyIcon className="size-3" />
                <span>Sao chép Mermaid</span>
              </>
            )}
          </Button>
        </div>
      )}

      {error ? (
        <div className="p-3 rounded-lg bg-bear/10 border border-bear/30 text-bear text-xs font-mono">
          {error}
        </div>
      ) : svgContent ? (
        <div
          className="w-full flex justify-center overflow-x-auto py-2 [&_svg]:max-w-full [&_svg]:h-auto text-foreground"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      ) : (
        <div className="py-8 text-center text-xs text-muted-foreground font-mono animate-pulse">
          Đang kết xuất sơ đồ Mermaid...
        </div>
      )}

      {description && (
        <p className="text-caption text-muted-foreground leading-relaxed pt-2 border-t border-border-subtle">
          {description}
        </p>
      )}
    </div>
  );
});
