"use client";

import React, { type FC, memo } from "react";
import {
  TypeIcon,
  StickyNoteIcon,
  SquareIcon,
  FolderIcon,
  CopyIcon,
  LayoutGridIcon,
  Maximize2Icon,
  Trash2Icon,
  DownloadIcon,
} from "lucide-react";
import { useCanvasStore, nextNodeId } from "./canvas-store";
import { useReactFlow, Position } from "@xyflow/react";
import { useI18n } from "@/lib/i18n";

type ContextMenuProps = {
  x: number;
  y: number;
  nodeId?: string;
  onClose: () => void;
};

export const CanvasContextMenu: FC<ContextMenuProps> = memo(({ x, y, nodeId, onClose }) => {
  const { t } = useI18n();
  const c = t.canvasUI;

  const addNode = useCanvasStore((s) => s.addNode);
  const duplicateSelected = useCanvasStore((s) => s.duplicateSelected);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);
  const autoLayout = useCanvasStore((s) => s.autoLayout);
  const exportDiagram = useCanvasStore((s) => s.exportDiagram);

  const { screenToFlowPosition, fitView } = useReactFlow();

  const flowPosition = screenToFlowPosition({ x, y });

  const handleAddNode = (type: string, extraData?: Record<string, unknown>) => {
    const id = nextNodeId(type);
    addNode({
      id,
      type,
      position: flowPosition,
      data: { label: "", ...extraData },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    });
    onClose();
  };

  const handleDuplicate = () => {
    duplicateSelected();
    onClose();
  };

  const handleDelete = () => {
    deleteSelected();
    onClose();
  };

  const handleLayout = (direction: "TB" | "LR") => {
    autoLayout(direction);
    onClose();
  };

  const handleExport = () => {
    const json = exportDiagram();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `canvas-diagram-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  return (
    <div
      style={{ top: y, left: x }}
      className="fixed z-50 flex min-w-[190px] flex-col rounded-2xl border border-border/80 bg-card/95 p-2 shadow-2xl backdrop-blur-md text-xs font-medium text-foreground"
      onClick={(e) => e.stopPropagation()}
    >
      {nodeId ? (
        <>
          <button
            type="button"
            onClick={handleDuplicate}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-muted text-foreground transition-colors"
          >
            <CopyIcon className="size-3.5 text-muted-foreground" />
            <span>{c.contextDuplicate}</span>
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-rose-500/10 text-rose-500 transition-colors"
          >
            <Trash2Icon className="size-3.5" />
            <span>{c.contextDelete}</span>
          </button>
        </>
      ) : (
        <>
          <span className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground/60">
            {c.contextAddNode}
          </span>
          <button
            type="button"
            onClick={() => handleAddNode("textNode", { label: c.nodeText })}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <TypeIcon className="size-3.5 text-muted-foreground" />
            <span>{c.nodeText}</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddNode("stickyNode", { label: c.nodeSticky, color: "yellow" })}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <StickyNoteIcon className="size-3.5 text-amber-500" />
            <span>{c.nodeSticky}</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddNode("shapeNode", { label: "", shape: "square" })}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <SquareIcon className="size-3.5 text-emerald-500" />
            <span>{c.nodeSquare}</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddNode("groupNode", { label: c.nodeGroupTitle })}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <FolderIcon className="size-3.5 text-blue-500" />
            <span>{c.nodeGroup}</span>
          </button>

          <div className="h-px bg-border/60 my-1" />

          <button
            type="button"
            onClick={() => handleLayout("TB")}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <LayoutGridIcon className="size-3.5 text-muted-foreground" />
            <span>{c.contextLayoutTB}</span>
          </button>
          <button
            type="button"
            onClick={() => handleLayout("LR")}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <LayoutGridIcon className="size-3.5 text-muted-foreground rotate-90" />
            <span>{c.contextLayoutLR}</span>
          </button>

          <div className="h-px bg-border/60 my-1" />

          <button
            type="button"
            onClick={() => {
              fitView({ padding: 0.2 });
              onClose();
            }}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <Maximize2Icon className="size-3.5 text-muted-foreground" />
            <span>{c.contextFitView}</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-muted text-foreground transition-colors"
          >
            <DownloadIcon className="size-3.5 text-muted-foreground" />
            <span>{c.contextExport}</span>
          </button>
        </>
      )}
    </div>
  );
});
CanvasContextMenu.displayName = "CanvasContextMenu";
