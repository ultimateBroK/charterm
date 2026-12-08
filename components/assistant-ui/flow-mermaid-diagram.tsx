"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import type { SyntaxHighlighterProps } from "@assistant-ui/react-streamdown";
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  BackgroundVariant,
  Handle,
  Position,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type NodeProps,
  type NodeTypes,
  type EdgeProps,
  type EdgeTypes,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  GitFork,
  HelpCircle,
  Maximize2,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  type FC,
  type ReactNode,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_GENTLE, useMotionSafe } from "@/lib/motion";
import { Button } from "@/components/panelui/button";
import {
  parseMermaidToReactFlow,
  type MermaidFlowNode,
} from "@/lib/mermaid-to-flow";
import { cn } from "@/lib/utils";
import { FROSTED_WINDOW_SURFACE } from "@/components/panelui/frosted-surface";

export type MermaidDiagramProps = SyntaxHighlighterProps & {
  className?: string;
};

const getHandleStyleClass = (pos?: Position) => {
  switch (pos) {
    case Position.Top:
      return "!top-0 !bottom-auto !left-1/2 !-translate-x-1/2 !translate-y-0 !size-0 !p-0 !min-w-0 !min-h-0 !border-0 opacity-0 pointer-events-none";
    case Position.Bottom:
      return "!top-full !bottom-auto !left-1/2 !-translate-x-1/2 !translate-y-0 !size-0 !p-0 !min-w-0 !min-h-0 !border-0 opacity-0 pointer-events-none";
    case Position.Left:
      return "!left-0 !right-auto !top-1/2 !translate-x-0 !-translate-y-1/2 !size-0 !p-0 !min-w-0 !min-h-0 !border-0 opacity-0 pointer-events-none";
    case Position.Right:
      return "!left-full !right-auto !top-1/2 !translate-x-0 !-translate-y-1/2 !size-0 !p-0 !min-w-0 !min-h-0 !border-0 opacity-0 pointer-events-none";
    default:
      return "!top-full !bottom-auto !left-1/2 !-translate-x-1/2 !translate-y-0 !size-0 !p-0 !min-w-0 !min-h-0 !border-0 opacity-0 pointer-events-none";
  }
};

// Custom Node for React Flow styled according to shape & design system
const CustomMermaidNode: FC<NodeProps<MermaidFlowNode>> = memo(
  ({ data, targetPosition, sourcePosition }) => {
    const shape = data.shape || "rounded";
    const label = data.label || "";

    const nodeWidth = (data as Record<string, unknown>).width as number | undefined;
    const nodeHeight = (data as Record<string, unknown>).height as number | undefined;

    const targetPos = targetPosition || Position.Top;
    const sourcePos = sourcePosition || Position.Bottom;

    // Detect financial / trading context for smart friendly color themes
    const upper = label.toUpperCase();

    // Smart price direction analysis (e.g. Entry: 4073, TP1: 4048 => Sell)
    const entryMatch = upper.match(/ENTRY:\s*(\d+(?:\.\d+)?)/);
    const tpMatch = upper.match(/TP\d?:\s*(\d+(?:\.\d+)?)/);

    let isPriceBearish = false;
    let isPriceBullish = false;
    if (entryMatch && tpMatch) {
      const entryVal = parseFloat(entryMatch[1]);
      const tpVal = parseFloat(tpMatch[1]);
      if (entryVal > 0 && tpVal > 0) {
        if (tpVal < entryVal) isPriceBearish = true;
        else if (tpVal > entryVal) isPriceBullish = true;
      }
    }

    // Strip liquidity location terms like "SELL-SIDE", "SELLSIDE", "BUY-SIDE", "BUYSIDE" to avoid false color tagging
    const cleanLabel = upper
      .replace(/SELL\s*-\s*SIDE|SELLSIDE|SELL\s+SIDE/g, "")
      .replace(/BUY\s*-\s*SIDE|BUYSIDE|BUY\s+SIDE/g, "");

    const hasSell =
      /\b(SELL|BEAR|BEARISH|HAWKISH|PUT|SHORT)\b/.test(cleanLabel) ||
      isPriceBearish;
    const hasBuy =
      /\b(BUY|BULL|BULLISH|DOVISH|CALL|LONG)\b/.test(cleanLabel) ||
      isPriceBullish;

    const isBearish = hasSell && !hasBuy;
    const isBullish = hasBuy && !hasSell;
    const isRisk =
      !isBearish &&
      !isBullish &&
      (upper.includes("SL:") || upper.includes("STOP"));

    // Diamond shape (Decision / Condition): rendered via SVG polygon
    if (shape === "diamond") {
      return (
        <div
          className="relative flex items-center justify-center p-4"
          style={{ width: nodeWidth ?? 160, height: nodeHeight ?? 90 }}
        >
          <svg
            className="text-warn/10 fill-warn/10 stroke-warn/80 dark:stroke-warn/80 absolute inset-0 h-full w-full stroke-[1.75] drop-shadow-sm overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <polygon points="50,0 100,50 50,100 0,50" />
          </svg>
          <div className="relative z-10 flex flex-col items-center justify-center px-4 py-2 text-center">
            <HelpCircle className="text-warn mb-1 size-3.5 opacity-80" />
            <div className="text-card-foreground font-sans text-xs font-semibold whitespace-pre-wrap">
              {label}
            </div>
          </div>
          <Handle
            type="target"
            position={targetPos}
            className={getHandleStyleClass(targetPos)}
          />
          <Handle
            type="source"
            position={sourcePos}
            className={getHandleStyleClass(sourcePos)}
          />
        </div>
      );
    }

    let shapeClasses =
      "rounded-xl border border-border bg-card text-card-foreground p-3.5 shadow-sm transition-colors duration-150 hover:border-primary/50";
    let IconComponent: FC<{ className?: string }> | null = null;
    let iconClass = "text-muted-foreground/70 mb-1 size-3.5";

    if (isBullish) {
      shapeClasses =
        "rounded-xl border border-bull/40 bg-bull/10 dark:bg-bull/20 text-bull dark:text-bull p-3.5 shadow-sm transition-colors duration-150";
      IconComponent = TrendingUp;
      iconClass = "text-bull mb-1 size-3.5";
    } else if (isBearish) {
      shapeClasses =
        "rounded-xl border border-bear/40 bg-bear/10 dark:bg-bear/20 text-bear dark:text-bear p-3.5 shadow-sm transition-colors duration-150";
      IconComponent = TrendingDown;
      iconClass = "text-bear mb-1 size-3.5";
    } else if (isRisk) {
      shapeClasses =
        "rounded-xl border border-warn/40 bg-warn/10 dark:bg-warn/20 text-warn dark:text-warn p-3.5 shadow-sm transition-colors duration-150";
      IconComponent = ShieldAlert;
      iconClass = "text-warn mb-1 size-3.5";
    } else if (shape === "circle") {
      shapeClasses =
        "rounded-full border border-primary/40 bg-card text-card-foreground p-4 shadow-sm text-center flex flex-col items-center justify-center";
      IconComponent = Sparkles;
    } else if (shape === "database") {
      shapeClasses =
        "rounded-b-lg rounded-t-sm border-2 border-t-4 border-info/50 bg-card text-card-foreground p-3.5 shadow-sm";
      IconComponent = Database;
      iconClass = "text-info mb-1 size-3.5";
    } else if (shape === "stadium") {
      shapeClasses =
        "rounded-full border border-bull/40 bg-bull/5 text-card-foreground px-5 py-2.5 shadow-sm";
      IconComponent = GitFork;
    } else if (shape === "rounded") {
      shapeClasses =
        "rounded-xl border border-border/80 bg-card text-card-foreground p-3.5 shadow-sm";
    }

    return (
      <div
        className={cn(
          "relative font-sans text-xs font-medium leading-relaxed flex flex-col items-center justify-center",
          shapeClasses,
        )}
        style={{
          width: nodeWidth ? `${nodeWidth}px` : undefined,
          minHeight: nodeHeight ? `${nodeHeight}px` : undefined,
        }}
      >
        <Handle
          type="target"
          position={targetPos}
          className={getHandleStyleClass(targetPos)}
        />

        <div className="flex flex-col items-center text-center">
          {IconComponent && <IconComponent className={iconClass} />}
          <div className="whitespace-pre-wrap">{label}</div>
        </div>

        <Handle
          type="source"
          position={sourcePos}
          className={getHandleStyleClass(sourcePos)}
        />
      </div>
    );
  },
);
CustomMermaidNode.displayName = "CustomMermaidNode";

const nodeTypes: NodeTypes = {
  mermaidNode: CustomMermaidNode as unknown as FC<NodeProps>,
};

const CustomMermaidEdge: FC<EdgeProps> = memo(
  ({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    style = {},
    markerEnd,
    label,
  }) => {
    const [edgePath, labelX, labelY] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    });

    return (
      <>
        <BaseEdge path={edgePath} markerEnd={markerEnd} style={style} />
        {label && (
          <EdgeLabelRenderer>
            <div
              style={{
                position: "absolute",
                transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
                pointerEvents: "all",
              }}
              className="nodrag nopan bg-card border-border text-card-foreground rounded-lg border px-2.5 py-1 text-[11px] font-medium shadow-sm text-center whitespace-pre-line leading-tight max-w-[220px]"
            >
              {label}
            </div>
          </EdgeLabelRenderer>
        )}
      </>
    );
  },
);
CustomMermaidEdge.displayName = "CustomMermaidEdge";

const edgeTypes: EdgeTypes = {
  default: CustomMermaidEdge as unknown as FC<EdgeProps>,
  mermaidEdge: CustomMermaidEdge as unknown as FC<EdgeProps>,
};

type MermaidZoomProps = {
  code: string;
  children: ReactNode;
};

function MermaidZoom({ code, children }: MermaidZoomProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { getSafeVariants } = useMotionSafe();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<MermaidFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Sync nodes and edges when modal opens or code changes
  useEffect(() => {
    if (isOpen) {
      const graph = parseMermaidToReactFlow(code);
      setNodes(graph.nodes);
      setEdges(graph.edges);
    }
  }, [isOpen, code, setNodes, setEdges]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    if (!isOpen) return;
    const orig = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = orig;
    };
  }, [isOpen]);

  return (
    <div
      data-slot="mermaid-zoom-wrap"
      className="aui-mermaid-zoom-wrap group/mermaid relative"
    >
      {children}
      <Button
        ref={triggerRef}
        variant="outline"
        size="icon-sm"
        data-slot="mermaid-zoom-trigger"
        aria-label="Expand diagram"
        onClick={() => setIsOpen(true)}
        className="aui-mermaid-zoom-trigger size-7 text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:border-muted-foreground/70 border-border bg-background absolute top-2 right-2 z-10 p-1.5 opacity-0 group-hover/mermaid:opacity-100 focus-visible:opacity-100"
      >
        <Maximize2 className="size-3.5" />
      </Button>

      {isMounted &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                key="mermaid-zoom-overlay"
                variants={getSafeVariants({
                  hidden: { opacity: 0, scale: 0.98 },
                  visible: { opacity: 1, scale: 1, transition: SPRING_GENTLE },
                  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.15 } },
                })}
                initial="hidden"
                animate="visible"
                exit="exit"
                data-slot="mermaid-zoom-overlay"
                role="dialog"
                aria-modal="true"
                aria-label="Diagram Fullscreen"
                className={cn(
                  "aui-mermaid-zoom-overlay fixed inset-0 z-50 flex flex-col",
                  FROSTED_WINDOW_SURFACE,
                  "border-0 rounded-none",
                )}
              >
                <div className="border-border bg-muted/40 flex items-center justify-between border-b px-4 py-2.5">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Sơ đồ tương tác (React Flow Canvas)
                  </span>
                  <Button
                    ref={closeRef}
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Close"
                    onClick={handleClose}
                    className="text-muted-foreground"
                  >
                    <X className="size-4" />
                  </Button>
                </div>

                <div className="relative h-full w-full flex-1">
                  <ReactFlow
                    key={isOpen ? "fullscreen-open" : "fullscreen-closed"}
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    nodeTypes={nodeTypes}
                    edgeTypes={edgeTypes}
                    fitView
                    fitViewOptions={{ padding: 0.15, includeHiddenNodes: true }}
                    minZoom={0.05}
                    maxZoom={2}
                    colorMode="system"
                  >
                    <Background
                      variant={BackgroundVariant.Dots}
                      gap={16}
                      size={1}
                    />
                    <Controls className="!border-border !bg-background !shadow-md" />
                  </ReactFlow>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
};

/**
 * React Flow diagram component replacing `beautiful-mermaid` SVG rendering.
 * Streaming-aware: shows skeleton while stream is running, renders canvas once complete.
 */
const MermaidDiagramImpl: FC<MermaidDiagramProps> = ({ code, className }) => {
  const aui = useAui();
  const hasPart = aui.part.source !== null;
  const isComplete = useAuiState(
    (s) => !hasPart || s.part.status.type !== "running",
  );

  const { initialNodes, initialEdges, error } = useMemo(() => {
    if (!isComplete) return { initialNodes: [], initialEdges: [], error: null };
    try {
      const graph = parseMermaidToReactFlow(code);
      return {
        initialNodes: graph.nodes,
        initialEdges: graph.edges,
        error: null,
      };
    } catch (err) {
      return {
        initialNodes: [],
        initialEdges: [],
        error: err instanceof Error ? err : new Error(String(err)),
      };
    }
  }, [isComplete, code]);

  const [nodes, setNodes, onNodesChange] =
    useNodesState<MermaidFlowNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  if (!isComplete) {
    return (
      <div
        data-slot="mermaid-skeleton"
        aria-label="Rendering diagram"
        className={cn(
          "aui-mermaid-skeleton bg-muted/50 border-border flex h-40 animate-pulse items-center justify-center gap-3 rounded-b-lg border p-4",
          className,
        )}
      >
        <div className="bg-muted-foreground/20 h-9 w-24 rounded-md" />
        <div className="bg-muted-foreground/20 h-px w-10" />
        <div className="bg-muted-foreground/20 h-9 w-24 rounded-md" />
        <div className="bg-muted-foreground/20 h-px w-10" />
        <div className="bg-muted-foreground/20 h-9 w-24 rounded-md" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        data-slot="mermaid-fallback"
        className={cn(
          "aui-mermaid-fallback bg-muted/75 rounded-b-lg p-4",
          className,
        )}
      >
        <pre className="overflow-x-auto text-xs">{code.trim()}</pre>
        <p className="text-muted-foreground border-border border-t pt-2 text-xs">
          Diagram could not be rendered
        </p>
      </div>
    );
  }

  return (
    <MermaidZoom code={code}>
      <div
        data-slot="mermaid-diagram"
        className={cn(
          "aui-mermaid-diagram border-border bg-muted/30 relative h-[400px] w-full overflow-hidden rounded-b-lg border",
          className,
        )}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.15, includeHiddenNodes: true }}
          minZoom={0.05}
          maxZoom={2}
          colorMode="system"
          attributionPosition="bottom-right"
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
          <Controls className="!border-border !bg-background !shadow-sm" />
        </ReactFlow>
      </div>
    </MermaidZoom>
  );
};

const MermaidDiagram = memo(MermaidDiagramImpl) as unknown as FC<MermaidDiagramProps> & {
  Zoom: typeof MermaidZoom;
};

MermaidDiagram.displayName = "MermaidDiagram";
MermaidDiagram.Zoom = MermaidZoom;

export { MermaidDiagram, MermaidDiagram as FlowMermaidDiagram, MermaidZoom };
