"use client";

import { type FC, useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { useTheme } from "next-themes";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  MarkerType,
  type NodeTypes,
  type EdgeTypes,
  type Node,
  ReactFlowProvider,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { useCanvasStore, type CanvasNodeData, nextNodeId } from "./canvas-store";
import {
  TextNode,
  StickyNode,
  ShapeNode,
  GroupNode,
  ImageNode,
  DatabaseNode,
} from "./custom-nodes";
import { ButtonEdge } from "./custom-edges";
import { NodePalette } from "./node-palette";
import { CanvasToolbar } from "./canvas-toolbar";
import { CanvasContextMenu } from "./canvas-context-menu";
import { useI18n } from "@/lib/i18n";

const nodeTypes: NodeTypes = {
  textNode: TextNode as unknown as FC,
  stickyNode: StickyNode as unknown as FC,
  shapeNode: ShapeNode as unknown as FC,
  groupNode: GroupNode as unknown as FC,
  imageNode: ImageNode as unknown as FC,
  databaseNode: DatabaseNode as unknown as FC,
};

const edgeTypes: EdgeTypes = {
  buttonEdge: ButtonEdge as unknown as FC,
};

function CanvasInner() {
  const { t } = useI18n();
  const c = t.canvasUI;

  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const viewport = useCanvasStore((s) => s.viewport);
  const snapToGrid = useCanvasStore((s) => s.snapToGrid);
  const backgroundVariant = useCanvasStore((s) => s.backgroundVariant);
  const defaultEdgeColor = useCanvasStore((s) => s.defaultEdgeColor);

  const onNodesChange = useCanvasStore((s) => s.onNodesChange);
  const onEdgesChange = useCanvasStore((s) => s.onEdgesChange);
  const onConnect = useCanvasStore((s) => s.onConnect);
  const setViewport = useCanvasStore((s) => s.setViewport);
  const addNode = useCanvasStore((s) => s.addNode);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);
  const duplicateSelected = useCanvasStore((s) => s.duplicateSelected);

  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId?: string } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const flowTheme = mounted && resolvedTheme === "dark" ? "dark" : "light";
  const gridColor = flowTheme === "dark" ? "#334155" : "#cbd5e1";

  const reactFlowWrapperRef = useRef<HTMLDivElement>(null);

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const wrapper = reactFlowWrapperRef.current;
      if (!wrapper) return;

      const bounds = wrapper.getBoundingClientRect();
      const position = {
        x: (e.clientX - bounds.left) / viewport.zoom - viewport.x,
        y: (e.clientY - bounds.top) / viewport.zoom - viewport.y,
      };

      const rawType = e.dataTransfer.getData("application/reactflow-type");
      if (!rawType) return;

      const id = nextNodeId(rawType);
      let node: Node<CanvasNodeData> | null = null;

      if (rawType === "textNode") {
        node = {
          id,
          type: "textNode",
          position,
          data: { label: c.nodeText },
          sourcePosition: Position.Bottom,
          targetPosition: Position.Top,
        };
      } else if (rawType === "stickyNode") {
        const color = e.dataTransfer.getData("application/color") || "yellow";
        node = {
          id,
          type: "stickyNode",
          position,
          data: { label: c.nodeSticky, color: color as CanvasNodeData["color"] },
          sourcePosition: Position.Bottom,
          targetPosition: Position.Top,
        };
      } else if (rawType === "shapeNode") {
        const shape = e.dataTransfer.getData("application/shape") || "square";
        node = {
          id,
          type: "shapeNode",
          position,
          data: { label: "", shape: shape as CanvasNodeData["shape"] },
          sourcePosition: Position.Bottom,
          targetPosition: Position.Top,
        };
      } else if (rawType === "groupNode") {
        node = {
          id,
          type: "groupNode",
          position,
          data: { label: c.nodeGroupTitle },
          style: { width: 300, height: 200 },
        };
      } else if (rawType === "imageNode") {
        node = {
          id,
          type: "imageNode",
          position,
          data: { label: c.nodeImage },
          style: { width: 220, height: 160 },
        };
      } else if (rawType === "databaseNode") {
        node = {
          id,
          type: "databaseNode",
          position,
          data: {
            label: c.nodeDbTitle,
            fields: [
              { id: "1", name: "id", type: "UUID", isPk: true },
              { id: "2", name: "name", type: "VARCHAR(255)" },
            ],
          },
        };
      }

      if (node) addNode(node);
    },
    [viewport, addNode, c],
  );

  const copySelected = useCanvasStore((s) => s.copySelected);
  const pasteCopied = useCanvasStore((s) => s.pasteCopied);
  const selectAll = useCanvasStore((s) => s.selectAll);
  const deselectAll = useCanvasStore((s) => s.deselectAll);
  const nudgeSelected = useCanvasStore((s) => s.nudgeSelected);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const isCtrl = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      // Delete / Backspace: Delete selected nodes or connections
      if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }

      // Ctrl/Cmd + D: Duplicate selected
      if (isCtrl && key === "d") {
        e.preventDefault();
        duplicateSelected();
      }

      // Ctrl/Cmd + C: Copy selected
      if (isCtrl && key === "c") {
        e.preventDefault();
        copySelected();
      }

      // Ctrl/Cmd + V: Paste copied
      if (isCtrl && key === "v") {
        e.preventDefault();
        pasteCopied();
      }

      // Ctrl/Cmd + A: Select All
      if (isCtrl && key === "a") {
        e.preventDefault();
        selectAll();
      }

      // Ctrl/Cmd + Z: Undo / Redo
      if (isCtrl && key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }

      // Ctrl/Cmd + Y: Redo
      if (isCtrl && key === "y") {
        e.preventDefault();
        redo();
      }

      // Escape: Deselect all
      if (e.key === "Escape") {
        deselectAll();
      }

      // Arrow Keys: Nudge selected nodes
      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 20 : 5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        nudgeSelected(dx, dy);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    deleteSelected,
    duplicateSelected,
    copySelected,
    pasteCopied,
    selectAll,
    deselectAll,
    undo,
    redo,
    nudgeSelected,
  ]);

  const onPaneContextMenu = useCallback((e: MouseEvent | React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const onNodeContextMenu = useCallback((e: MouseEvent | React.MouseEvent, node: Node) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
  }, []);

  const onPaneClick = useCallback(() => {
    setContextMenu(null);
  }, []);

  const getBgVariant = () => {
    if (backgroundVariant === "lines") return BackgroundVariant.Lines;
    if (backgroundVariant === "cross") return BackgroundVariant.Cross;
    if (backgroundVariant === "dots") return BackgroundVariant.Dots;
    return undefined;
  };

  const nodeMiniMapColor = (n: Node) => {
    if (n.type === "stickyNode") return "#eab308";
    if (n.type === "groupNode") return "#10b981";
    if (n.type === "databaseNode") return "#3b82f6";
    if (n.type === "imageNode") return "#a855f7";
    return flowTheme === "dark" ? "#475569" : "#cbd5e1";
  };

  return (
    <div
      className="relative flex h-full w-full gap-3 p-3 overflow-hidden bg-background"
      ref={reactFlowWrapperRef}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <aside className="glass-surface z-20 hidden h-full w-[240px] shrink-0 flex-col rounded-3xl border border-border/40 shadow-lg md:flex overflow-hidden">
        <div className="flex h-12 shrink-0 items-center border-b border-border/20 px-4 bg-muted/20">
          <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            {c.paletteTitle}
          </span>
        </div>
        <NodePalette className="flex-1 overflow-y-auto" />
      </aside>

      <div className="relative flex-1 rounded-3xl border border-border/40 overflow-hidden shadow-lg" onClick={onPaneClick}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          defaultViewport={viewport}
          onMoveEnd={(_, vp) => setViewport(vp)}
          fitView={false}
          minZoom={0.05}
          maxZoom={3}
          colorMode={flowTheme}
          snapToGrid={snapToGrid}
          snapGrid={[15, 15]}
          onPaneContextMenu={onPaneContextMenu}
          onNodeContextMenu={onNodeContextMenu}
          defaultEdgeOptions={{
            type: "buttonEdge",
            animated: true,
            markerEnd: {
              type: MarkerType.ArrowClosed,
              width: 18,
              height: 18,
              color: defaultEdgeColor,
            },
            style: { strokeWidth: 2, stroke: defaultEdgeColor },
          }}
          deleteKeyCode={["Delete", "Backspace"]}
          multiSelectionKeyCode="Shift"
          selectionOnDrag
          panOnDrag={[1, 2]}
          selectNodesOnDrag={false}
          className="h-full w-full"
        >
          {backgroundVariant !== "none" && (
            <Background variant={getBgVariant()} gap={20} size={1.5} color={gridColor} />
          )}

          <Controls className="!border-border !bg-card/90 !text-card-foreground !shadow-md !rounded-2xl" />
          <MiniMap
            className="!border-border !bg-card/90 !shadow-md !rounded-2xl overflow-hidden"
            nodeColor={nodeMiniMapColor}
            nodeStrokeWidth={2}
            maskColor={flowTheme === "dark" ? "rgba(0, 0, 0, 0.6)" : "rgba(240, 240, 240, 0.6)"}
            pannable
            zoomable
          />
        </ReactFlow>

        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 max-w-[calc(100%-1.5rem)]">
          <div className="pointer-events-auto max-w-full">
            <CanvasToolbar />
          </div>
        </div>

        {contextMenu && (
          <CanvasContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            nodeId={contextMenu.nodeId}
            onClose={() => setContextMenu(null)}
          />
        )}
      </div>
    </div>
  );
}

export function CanvasPage() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
