"use client";

import { useEffect, useId, useRef, useState, memo } from "react";
import { CheckIcon, CopyIcon, LayersIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Canvas } from "@/components/panelui/canvas";
import { Frame } from "@/components/panelui/frame";
import { Spinner } from "@/components/panelui/spinner";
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
  const viewport = useRef<HTMLDivElement>(null);
  const [canExpand, setCanExpand] = useState(false);
  const [expanded, setExpanded] = useState(false);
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
            theme: "base",
            themeVariables: isLight
              ? {
                  darkMode: false,
                  background: "transparent",
                  primaryColor: "#ffffff",
                  primaryTextColor: "#09090b",
                  primaryBorderColor: "#d4d4d8",
                  secondaryColor: "#f4f4f5",
                  tertiaryColor: "#fafafa",
                  lineColor: "#71717a",
                  edgeLabelBackground: "#ffffff",
                  clusterBkg: "rgba(9,9,11,0.02)",
                  clusterBorder: "#e4e4e7",
                  fontFamily: "var(--font-sans), system-ui, sans-serif",
                  fontSize: "12px",
                }
              : {
                  darkMode: true,
                  background: "transparent",
                  primaryColor: "#060606",
                  primaryTextColor: "#f4f4f5",
                  primaryBorderColor: "#1f1f22",
                  secondaryColor: "#0c0c0e",
                  tertiaryColor: "#040404",
                  lineColor: "#52525b",
                  edgeLabelBackground: "#000000",
                  clusterBkg: "rgba(255,255,255,0.015)",
                  clusterBorder: "#1e1e21",
                  fontFamily: "var(--font-sans), system-ui, sans-serif",
                  fontSize: "12px",
                },
            themeCSS:
              ".node rect, .node polygon, .node circle { stroke-width: 1px; rx: 8px; ry: 8px; } .cluster rect { rx: 10px; ry: 10px; stroke-dasharray: 3 3; } .edgeLabel { font-family: var(--font-mono), monospace; font-size: 11px; padding: 2px 6px; }",
            securityLevel: "loose",
            suppressErrorRendering: true,
            flowchart: {
              curve: "basis",
              htmlLabels: true,
              useMaxWidth: false,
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

  useEffect(() => {
    const box = viewport.current;
    const svg = box?.querySelector("svg");
    if (!box || !svg || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setCanExpand(svg.viewBox.baseVal.width > box.clientWidth + 1);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [svgContent]);

  const copySource = () => {
    navigator.clipboard.writeText(chart.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Frame variant="band" className="my-4">
      <Frame.Header className="flex flex-wrap justify-between gap-2">
        <Frame.Title className="flex items-center gap-2 text-xs sm:text-sm font-mono font-semibold">
          <LayersIcon className="size-3.5 text-primary shrink-0" />
          <span>{title || "Sơ đồ Mermaid"}</span>
        </Frame.Title>
        <Frame.Action className="flex flex-wrap items-center gap-1">
          {canExpand && (
            <Button
              size="xs"
              variant="outline"
              aria-pressed={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "Vừa khung" : "Phóng to"}
            </Button>
          )}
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
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="p-0 overflow-hidden">
        <Canvas className="bg-card/40">
          <Canvas.Pattern variant="dots" gap={16} size={0.75} strength="20%" fade="edges" />
          <Canvas.Spotlight radius={120} />
          <Canvas.Content className="p-3.5 sm:p-4">
            {error ? (
              <Alert tone="destructive" variant="plain">
                <Alert.Icon />
                <Alert.Description className="text-xs font-mono">
                  {error}
                </Alert.Description>
              </Alert>
            ) : svgContent ? (
              <div
                ref={viewport}
                data-expanded={expanded}
                role="region"
                aria-label={title || "Sơ đồ Mermaid"}
                tabIndex={0}
                className="w-full overflow-x-auto py-1 [&>svg]:mx-auto [&>svg]:max-w-full data-[expanded=true]:[&>svg]:max-w-none [&>svg]:h-auto text-foreground"
                dangerouslySetInnerHTML={{ __html: svgContent }}
              />
            ) : (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground font-mono">
                <Spinner size="sm" />
                <span>Đang kết xuất sơ đồ Mermaid...</span>
              </div>
            )}
          </Canvas.Content>
        </Canvas>
      </Frame.Panel>

      {description && (
        <Frame.Footer>
          <p className="text-caption text-muted-foreground leading-relaxed">
            {description}
          </p>
        </Frame.Footer>
      )}
    </Frame>
  );
});
