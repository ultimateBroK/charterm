"use client";

import { type FC, memo, useCallback } from "react";
import {
  StickyNoteIcon,
  SquareIcon,
  CircleIcon,
  DiamondIcon,
  TypeIcon,
  FolderIcon,
  ImageIcon,
  DatabaseIcon,
  GitForkIcon,
  WorkflowIcon,
  BrainCircuitIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCanvasStore } from "./canvas-store";
import { useI18n } from "@/lib/i18n";

type PaletteItemDef = {
  id: string;
  labelKey?: keyof typeof import("@/lib/i18n").MESSAGES["en"]["canvasUI"];
  label?: string;
  Icon: FC<{ className?: string }>;
  nodeType: string;
  extraData?: Record<string, string>;
};

const PALETTE_ITEMS: PaletteItemDef[] = [
  {
    id: "text",
    labelKey: "nodeText",
    Icon: TypeIcon,
    nodeType: "textNode",
  },
  {
    id: "sticky-yellow",
    labelKey: "nodeSticky",
    Icon: StickyNoteIcon,
    nodeType: "stickyNode",
    extraData: { color: "yellow" },
  },
  {
    id: "group-container",
    labelKey: "nodeGroup",
    Icon: FolderIcon,
    nodeType: "groupNode",
    extraData: { label: "Group Container" },
  },
  {
    id: "image-card",
    labelKey: "nodeImage",
    Icon: ImageIcon,
    nodeType: "imageNode",
  },
  {
    id: "database-table",
    labelKey: "nodeDatabase",
    Icon: DatabaseIcon,
    nodeType: "databaseNode",
    extraData: { label: "Database Table" },
  },
  {
    id: "square",
    labelKey: "nodeSquare",
    Icon: SquareIcon,
    nodeType: "shapeNode",
    extraData: { shape: "square" },
  },
  {
    id: "circle",
    labelKey: "nodeCircle",
    Icon: CircleIcon,
    nodeType: "shapeNode",
    extraData: { shape: "circle" },
  },
  {
    id: "diamond",
    labelKey: "nodeDiamond",
    Icon: DiamondIcon,
    nodeType: "shapeNode",
    extraData: { shape: "diamond" },
  },
];

type PaletteItemProps = {
  item: PaletteItemDef;
  label: string;
};

const PaletteItem: FC<PaletteItemProps> = memo(({ item, label }) => {
  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      e.dataTransfer.setData("application/reactflow-type", item.nodeType);
      e.dataTransfer.effectAllowed = "move";
      if (item.extraData) {
        for (const [key, val] of Object.entries(item.extraData)) {
          e.dataTransfer.setData(`application/${key}`, val);
        }
      }
    },
    [item],
  );

  return (
    <button
      type="button"
      draggable
      onDragStart={handleDragStart}
      className={cn(
        "group flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-xs font-semibold transition-all",
        "border border-border/60 bg-muted/20 hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:shadow-md",
        "touch-manipulation cursor-grab active:cursor-grabbing text-foreground/90 active:scale-[0.98]",
      )}
    >
      <div className="flex size-7 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-500 transition-colors group-hover:bg-emerald-500 group-hover:text-white shrink-0">
        <item.Icon className="size-3.5" />
      </div>
      <span className="truncate font-medium">{label}</span>
    </button>
  );
});
PaletteItem.displayName = "PaletteItem";

type NodePaletteProps = {
  className?: string;
};

export function NodePalette({ className }: NodePaletteProps) {
  const { t } = useI18n();
  const c = t.canvasUI;
  const loadTemplate = useCanvasStore((s) => s.loadTemplate);

  return (
    <div className={cn("flex flex-col gap-4 p-3", className)}>
      <div className="flex flex-col gap-2 rounded-2xl border border-border/40 bg-card/40 p-2.5 shadow-sm">
        <span className="px-1 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground/70">
          {c.paletteBlocks}
        </span>
        <div className="flex flex-col gap-1.5">
          {PALETTE_ITEMS.map((item) => (
            <PaletteItem
              key={item.id}
              item={item}
              label={item.label || (item.labelKey ? c[item.labelKey] : item.id)}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-border/40 bg-card/40 p-2.5 shadow-sm">
        <span className="px-1 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground/70">
          {c.paletteTemplates}
        </span>
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => loadTemplate("flowchart")}
            className="group flex w-full items-center gap-2.5 rounded-2xl border border-border/60 bg-muted/20 px-3 py-2 text-xs font-semibold text-foreground/90 hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <div className="flex size-7 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-500 shrink-0">
              <WorkflowIcon className="size-3.5" />
            </div>
            <span className="truncate font-medium">{c.tplFlowchart}</span>
          </button>
          <button
            type="button"
            onClick={() => loadTemplate("erd")}
            className="group flex w-full items-center gap-2.5 rounded-2xl border border-border/60 bg-muted/20 px-3 py-2 text-xs font-semibold text-foreground/90 hover:border-blue-500/50 hover:bg-blue-500/10 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <div className="flex size-7 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-500 shrink-0">
              <GitForkIcon className="size-3.5" />
            </div>
            <span className="truncate font-medium">{c.tplErd}</span>
          </button>
          <button
            type="button"
            onClick={() => loadTemplate("mindmap")}
            className="group flex w-full items-center gap-2.5 rounded-2xl border border-border/60 bg-muted/20 px-3 py-2 text-xs font-semibold text-foreground/90 hover:border-amber-500/50 hover:bg-amber-500/10 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <div className="flex size-7 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-500 shrink-0">
              <BrainCircuitIcon className="size-3.5" />
            </div>
            <span className="truncate font-medium">{c.tplMindmap}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
