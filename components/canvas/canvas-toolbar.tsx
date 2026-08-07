"use client";

import { type FC, memo, useCallback, useRef } from "react";
import {
  Trash2Icon,
  Undo2Icon,
  Redo2Icon,
  Maximize2Icon,
  LayoutGridIcon,
  GridIcon,
  UploadIcon,
  DownloadIcon,
  SplineIcon,
} from "lucide-react";
import { useReactFlow } from "@xyflow/react";
import { cn } from "@/lib/utils";
import {
  useCanvasStore,
  type BackgroundType,
  type EdgeTypeOption,
} from "./canvas-store";
import { useI18n } from "@/lib/i18n";

type ToolbarButtonProps = {
  icon: FC<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  active?: boolean;
  hideTextOnSmall?: boolean;
};

const ToolbarButton: FC<ToolbarButtonProps> = memo(
  ({ icon: Icon, label, onClick, disabled, danger, active, hideTextOnSmall }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition-all whitespace-nowrap",
        "border border-border/70 bg-card/60 hover:bg-muted/70 disabled:opacity-30 disabled:cursor-not-allowed",
        active && "bg-emerald-500/10 border-emerald-500/50 text-emerald-600 dark:text-emerald-400",
        danger
          ? "hover:border-rose-500/40 hover:text-rose-500"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className={cn(hideTextOnSmall ? "hidden xl:inline" : "hidden sm:inline")}>
        {label}
      </span>
    </button>
  ),
);
ToolbarButton.displayName = "ToolbarButton";

type CanvasToolbarProps = {
  className?: string;
};

export function CanvasToolbar({ className }: CanvasToolbarProps) {
  const { t } = useI18n();
  const c = t.canvasUI;

  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);
  const historyIndex = useCanvasStore((s) => s.historyIndex);
  const historyLength = useCanvasStore((s) => s.history.length);

  const autoLayout = useCanvasStore((s) => s.autoLayout);
  const snapToGrid = useCanvasStore((s) => s.snapToGrid);
  const setSnapToGrid = useCanvasStore((s) => s.setSnapToGrid);
  const backgroundVariant = useCanvasStore((s) => s.backgroundVariant);
  const setBackgroundVariant = useCanvasStore((s) => s.setBackgroundVariant);
  const defaultEdgeType = useCanvasStore((s) => s.defaultEdgeType);
  const setDefaultEdgeType = useCanvasStore((s) => s.setDefaultEdgeType);

  const exportDiagram = useCanvasStore((s) => s.exportDiagram);
  const importDiagram = useCanvasStore((s) => s.importDiagram);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const reactFlow = useReactFlow();

  const handleFitView = useCallback(() => {
    reactFlow.fitView({ padding: 0.2 });
  }, [reactFlow]);

  const handleExportJSON = useCallback(() => {
    const json = exportDiagram();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `canvas-diagram-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [exportDiagram]);

  const handleImportJSON = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (text) {
          const success = importDiagram(text);
          if (success) handleFitView();
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    },
    [importDiagram, handleFitView],
  );

  const cycleBackground = useCallback(() => {
    const variants: BackgroundType[] = ["dots", "lines", "cross", "none"];
    const idx = variants.indexOf(backgroundVariant);
    const next = variants[(idx + 1) % variants.length];
    setBackgroundVariant(next);
  }, [backgroundVariant, setBackgroundVariant]);

  const cycleEdgeType = useCallback(() => {
    const types: EdgeTypeOption[] = ["buttonEdge", "smoothstep", "default", "straight"];
    const idx = types.indexOf(defaultEdgeType);
    const next = types[(idx + 1) % types.length];
    setDefaultEdgeType(next);
  }, [defaultEdgeType, setDefaultEdgeType]);

  return (
    <div
      className={cn(
        "flex flex-nowrap items-center gap-1 overflow-x-auto max-w-full scrollbar-none rounded-2xl border border-border/80 bg-card/95 p-1 shadow-xl backdrop-blur-md",
        className,
      )}
    >
      <ToolbarButton
        icon={Undo2Icon}
        label={c.undo}
        onClick={undo}
        disabled={historyIndex < 0}
        hideTextOnSmall
      />
      <ToolbarButton
        icon={Redo2Icon}
        label={c.redo}
        onClick={redo}
        disabled={historyIndex >= historyLength - 1}
        hideTextOnSmall
      />

      <div className="h-3.5 w-px bg-border/60 mx-0.5 shrink-0" />

      <ToolbarButton
        icon={LayoutGridIcon}
        label={c.layoutTB}
        onClick={() => autoLayout("TB")}
      />
      <ToolbarButton
        icon={LayoutGridIcon}
        label={c.layoutLR}
        onClick={() => autoLayout("LR")}
      />

      <div className="h-3.5 w-px bg-border/60 mx-0.5 shrink-0" />

      <ToolbarButton
        icon={SplineIcon}
        label={`${c.edgeType} ${defaultEdgeType}`}
        onClick={cycleEdgeType}
        active={defaultEdgeType === "buttonEdge"}
      />

      <ToolbarButton
        icon={GridIcon}
        label={`${c.snap} ${snapToGrid ? c.snapOn : c.snapOff}`}
        onClick={() => setSnapToGrid(!snapToGrid)}
        active={snapToGrid}
      />

      <ToolbarButton
        icon={GridIcon}
        label={`${c.bg} ${backgroundVariant}`}
        onClick={cycleBackground}
      />

      <div className="h-3.5 w-px bg-border/60 mx-0.5 shrink-0" />

      <ToolbarButton icon={Maximize2Icon} label={c.fitView} onClick={handleFitView} />
      <ToolbarButton icon={Trash2Icon} label={c.delete} onClick={deleteSelected} danger />

      <div className="h-3.5 w-px bg-border/60 mx-0.5 shrink-0" />

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportJSON}
        className="hidden"
      />
      <ToolbarButton
        icon={UploadIcon}
        label={c.importJSON}
        onClick={() => fileInputRef.current?.click()}
        hideTextOnSmall
      />
      <ToolbarButton
        icon={DownloadIcon}
        label={c.exportJSON}
        onClick={handleExportJSON}
        hideTextOnSmall
      />
    </div>
  );
}
