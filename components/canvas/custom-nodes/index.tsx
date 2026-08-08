"use client";

import React, { type FC, memo, useCallback, useRef, useState } from "react";
import {
  Handle,
  Position,
  NodeResizer,
  NodeToolbar,
  type NodeProps,
} from "@xyflow/react";
import {
  CopyIcon,
  Trash2Icon,
  ArrowUpIcon,
  ArrowDownIcon,
  ImageIcon,
  PlusIcon,
  KeyIcon,
  FolderIcon,
  ChevronRightIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useCanvasStore,
  type CanvasNodeData,
  type StickyColor,
  type CanvasNodeShape,
  type DatabaseField,
} from "../canvas-store";
import { useI18n } from "@/lib/i18n";

const handlePositions = [
  { pos: Position.Top, id: "top" },
  { pos: Position.Right, id: "right" },
  { pos: Position.Bottom, id: "bottom" },
  { pos: Position.Left, id: "left" },
];

export const NodeHandles: FC = () => {
  return (
    <>
      {handlePositions.map(({ pos, id }) => (
        <React.Fragment key={id}>
          <Handle
            type="target"
            position={pos}
            id={`target-${id}`}
            className="!size-3 !border-2 !border-[#18181c] !bg-blue-500 hover:!bg-blue-400 opacity-70 group-hover:opacity-100 hover:!scale-125 transition-all !pointer-events-auto z-10"
          />
          <Handle
            type="source"
            position={pos}
            id={`source-${id}`}
            className="!size-3 !border-2 !border-[#18181c] !bg-blue-500 hover:!bg-blue-400 opacity-70 group-hover:opacity-100 hover:!scale-125 transition-all !pointer-events-auto z-10"
          />
        </React.Fragment>
      ))}
    </>
  );
};

type NodeFloatingToolbarProps = {
  nodeId: string;
  color?: string;
  onColorChange?: (color: string) => void;
  colorOptions?: { id: string; bg: string }[];
};

const NodeFloatingToolbar: FC<NodeFloatingToolbarProps> = memo(
  ({ nodeId, onColorChange, colorOptions }) => {
    const { t } = useI18n();
    const c = t.canvasUI;
    const duplicateSelected = useCanvasStore((s) => s.duplicateSelected);
    const deleteSelected = useCanvasStore((s) => s.deleteSelected);
    const bringToFront = useCanvasStore((s) => s.bringToFront);
    const sendToBack = useCanvasStore((s) => s.sendToBack);

    return (
      <NodeToolbar
        isVisible={undefined}
        position={Position.Top}
        className="flex items-center gap-1 rounded-2xl border border-border/80 bg-card/95 p-1.5 shadow-xl backdrop-blur-md"
      >
        {colorOptions && onColorChange && (
          <div className="flex items-center gap-1 border-r border-border/60 pr-1.5 mr-0.5">
            {colorOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onColorChange(opt.id)}
                className={cn(
                  "size-4 rounded-full border border-black/20 transition-transform hover:scale-125",
                  opt.bg,
                )}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={duplicateSelected}
          title={c.contextDuplicate}
          className="flex size-6 items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <CopyIcon className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={() => bringToFront(nodeId)}
          title="Bring to Front"
          className="flex size-6 items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowUpIcon className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={() => sendToBack(nodeId)}
          title="Send to Back"
          className="flex size-6 items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowDownIcon className="size-3.5" />
        </button>

        <div className="h-4 w-px bg-border/60 my-auto mx-0.5" />

        <button
          type="button"
          onClick={deleteSelected}
          title={c.contextDelete}
          className="flex size-6 items-center justify-center rounded-lg hover:bg-rose-500/20 text-rose-500 transition-colors"
        >
          <Trash2Icon className="size-3.5" />
        </button>
      </NodeToolbar>
    );
  },
);
NodeFloatingToolbar.displayName = "NodeFloatingToolbar";

const stickyPalette: Record<StickyColor, string> = {
  yellow:
    "bg-amber-100 dark:bg-amber-950/90 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100",
  pink:
    "bg-rose-100 dark:bg-rose-950/90 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100",
  green:
    "bg-emerald-100 dark:bg-emerald-950/90 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100",
  blue:
    "bg-sky-100 dark:bg-sky-950/90 border-sky-300 dark:border-sky-700 text-sky-950 dark:text-sky-100",
  purple:
    "bg-violet-100 dark:bg-violet-950/90 border-violet-300 dark:border-violet-700 text-violet-950 dark:text-violet-100",
  dark:
    "bg-zinc-800 border-zinc-700 text-zinc-100 dark:bg-zinc-900 dark:border-zinc-800",
};

const stickyColorOpts = [
  { id: "yellow", bg: "bg-amber-400" },
  { id: "pink", bg: "bg-rose-400" },
  { id: "green", bg: "bg-emerald-400" },
  { id: "blue", bg: "bg-sky-400" },
  { id: "purple", bg: "bg-violet-400" },
  { id: "dark", bg: "bg-zinc-700" },
];

export const StickyNode: FC<NodeProps> = memo(({ id, data, selected }) => {
  const { t } = useI18n();
  const c = t.canvasUI;
  const typed = data as unknown as CanvasNodeData & { color?: StickyColor };
  const color = typed.color || "yellow";
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  const [editing, setEditing] = useState(false);
  const [localLabel, setLocalLabel] = useState(typed.label || "");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const commitEdit = useCallback(() => {
    setEditing(false);
    updateNodeData(id, { label: localLabel });
  }, [id, localLabel, updateNodeData]);

  return (
    <div
      onDoubleClick={() => {
        setEditing(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      }}
      className={cn(
        "group relative flex h-full min-h-[100px] w-full min-w-[160px] flex-col gap-1.5 rounded-2xl border-2 p-3.5 shadow-md transition-all",
        stickyPalette[color],
        selected && "ring-2 ring-emerald-500 ring-offset-2 ring-offset-background border-emerald-500",
      )}
    >
      <NodeResizer minWidth={140} minHeight={90} isVisible={selected} lineClassName="!border-emerald-500" />
      <NodeFloatingToolbar
        nodeId={id}
        color={color}
        onColorChange={(c) => updateNodeData(id, { color: c })}
        colorOptions={stickyColorOpts}
      />
      <NodeHandles />

      {editing ? (
        <textarea
          ref={inputRef}
          value={localLabel}
          onChange={(e) => setLocalLabel(e.target.value)}
          onBlur={commitEdit}
          className="h-full w-full resize-none bg-transparent text-xs font-semibold leading-relaxed outline-none"
        />
      ) : (
        <div className="whitespace-pre-wrap text-xs font-semibold leading-relaxed select-none">
          {typed.label || c.nodeStickyPlaceholder}
        </div>
      )}
    </div>
  );
});
StickyNode.displayName = "StickyNode";

const shapeClasses: Record<CanvasNodeShape, string> = {
  square: "rounded-2xl",
  circle: "rounded-full aspect-square",
  diamond: "rotate-45 rounded-xl",
  pill: "rounded-full",
  triangle: "clip-path-triangle rounded-md",
};

export const ShapeNode: FC<NodeProps> = memo(({ id, data, selected }) => {
  const typed = data as unknown as CanvasNodeData;
  const shape = typed.shape || "square";
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  const [editing, setEditing] = useState(false);
  const [localLabel, setLocalLabel] = useState(typed.label || "");
  const inputRef = useRef<HTMLInputElement>(null);

  const commitEdit = useCallback(() => {
    setEditing(false);
    updateNodeData(id, { label: localLabel });
  }, [id, localLabel, updateNodeData]);

  const isDiamond = shape === "diamond";

  return (
    <div
      onDoubleClick={() => {
        setEditing(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      }}
      className={cn(
        "group relative flex size-full min-size-[70px] items-center justify-center p-3 transition-all",
        !isDiamond && shapeClasses[shape],
        !isDiamond && "border-2 border-emerald-500/60 bg-card text-card-foreground shadow-md dark:border-emerald-500/70 dark:bg-zinc-900/90",
        selected && !isDiamond && "ring-2 ring-emerald-500 ring-offset-2 ring-offset-background border-emerald-500",
      )}
    >
      <NodeResizer minWidth={70} minHeight={60} isVisible={selected} lineClassName="!border-emerald-500" />
      <NodeFloatingToolbar nodeId={id} />
      <NodeHandles />

      {/* Pixel-perfect SVG Diamond Background */}
      {isDiamond && (
        <svg
          className="absolute inset-0 size-full overflow-visible pointer-events-none drop-shadow-sm"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <polygon
            points="50,2 98,50 50,98 2,50"
            className={cn(
              "fill-card stroke-emerald-500/60 stroke-[3] transition-all dark:fill-zinc-900/95 dark:stroke-emerald-500/80",
              selected && "stroke-emerald-500 stroke-[4]",
            )}
          />
        </svg>
      )}

      <div className="relative z-10 flex size-full items-center justify-center px-4 py-2 text-center">
        {editing ? (
          <input
            ref={inputRef}
            type="text"
            value={localLabel}
            onChange={(e) => setLocalLabel(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => e.key === "Enter" && commitEdit()}
            className="w-full bg-transparent text-center text-xs font-bold outline-none text-foreground"
          />
        ) : (
          <span className="text-center text-xs font-bold leading-tight text-foreground select-none">
            {typed.label || shape}
          </span>
        )}
      </div>
    </div>
  );
});
ShapeNode.displayName = "ShapeNode";

export const TextNode: FC<NodeProps> = memo(({ id, data, selected }) => {
  const { t } = useI18n();
  const c = t.canvasUI;
  const typed = data as unknown as CanvasNodeData;
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  const [editing, setEditing] = useState(false);
  const [localLabel, setLocalLabel] = useState(typed.label || "");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const commitEdit = useCallback(() => {
    setEditing(false);
    updateNodeData(id, { label: localLabel });
  }, [id, localLabel, updateNodeData]);

  return (
    <div
      className={cn(
        "group relative flex w-[260px] flex-col rounded-2xl border border-[#27272a] bg-[#18181c] text-zinc-100 shadow-2xl transition-all",
        selected && "border-blue-500 ring-2 ring-blue-500/40",
      )}
    >
      <NodeResizer minWidth={180} minHeight={80} isVisible={selected} lineClassName="!border-blue-500" />
      <NodeFloatingToolbar nodeId={id} />
      <NodeHandles />

      {/* Header bar with pill tag */}
      <div className="flex items-center justify-between border-b border-[#27272a] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-3 rounded-[3px] bg-blue-500 shrink-0" />
          <span className="truncate text-xs font-semibold text-zinc-100 select-none">
            {typed.subLabel || "Text Block"}
          </span>
        </div>

        <button
          type="button"
          onClick={deleteSelected}
          title="Delete node"
          className="flex size-5 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
        >
          <Trash2Icon className="size-3.5" />
        </button>
      </div>

      <div
        onDoubleClick={() => {
          setEditing(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="p-3.5 text-xs"
      >
        {editing ? (
          <textarea
            ref={inputRef}
            value={localLabel}
            onChange={(e) => setLocalLabel(e.target.value)}
            onBlur={commitEdit}
            className="w-full resize-none rounded-lg border border-[#2c2c34] bg-[#111116] p-2.5 text-xs font-medium text-zinc-200 outline-none focus:border-zinc-500 transition-colors"
            rows={3}
          />
        ) : (
          <div className="whitespace-pre-wrap font-medium text-zinc-200 leading-relaxed select-none">
            {typed.label || c.nodeTextPlaceholder}
          </div>
        )}
      </div>
    </div>
  );
});
TextNode.displayName = "TextNode";

export const GroupNode: FC<NodeProps> = memo(({ id, data, selected }) => {
  const { t } = useI18n();
  const c = t.canvasUI;
  const typed = data as unknown as CanvasNodeData;
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(typed.label || c.nodeGroupTitle);
  const inputRef = useRef<HTMLInputElement>(null);

  const commitEdit = useCallback(() => {
    setEditing(false);
    updateNodeData(id, { label: title });
  }, [id, title, updateNodeData]);

  return (
    <div
      className={cn(
        "group relative flex h-full min-h-[180px] w-full min-w-[280px] flex-col rounded-2xl border border-dashed border-blue-500/40 bg-[#18181c]/60 p-4 transition-all backdrop-blur-sm",
        selected && "ring-2 ring-blue-500 border-blue-500 border-solid",
      )}
    >
      <NodeResizer minWidth={220} minHeight={150} isVisible={selected} lineClassName="!border-blue-500" />
      <NodeFloatingToolbar nodeId={id} />

      <div className="flex items-center justify-between border-b border-[#27272a] pb-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="size-3 rounded-[3px] bg-slate-400 shrink-0" />
          <FolderIcon className="size-4 text-blue-400" />
          {editing ? (
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => e.key === "Enter" && commitEdit()}
              className="bg-transparent text-xs font-bold text-zinc-100 outline-none border-b border-blue-500"
            />
          ) : (
            <span
              onDoubleClick={() => {
                setEditing(true);
                requestAnimationFrame(() => inputRef.current?.focus());
              }}
              className="text-xs font-bold text-zinc-200 select-none cursor-pointer"
            >
              {typed.label || c.nodeGroupTitle}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={deleteSelected}
          title="Delete group"
          className="flex size-5 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
        >
          <Trash2Icon className="size-3.5" />
        </button>
      </div>
    </div>
  );
});
GroupNode.displayName = "GroupNode";

export const ImageNode: FC<NodeProps> = memo(({ id, data, selected }) => {
  const { t } = useI18n();
  const c = t.canvasUI;
  const typed = data as unknown as CanvasNodeData;
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  const [urlInput, setUrlInput] = useState(typed.imageUrl || "");
  const [showInput, setShowInput] = useState(!typed.imageUrl);

  const handleApplyUrl = useCallback(() => {
    if (urlInput.trim()) {
      updateNodeData(id, { imageUrl: urlInput.trim() });
      setShowInput(false);
    }
  }, [id, urlInput, updateNodeData]);

  return (
    <div
      className={cn(
        "group relative flex w-[260px] flex-col overflow-hidden rounded-2xl border border-[#27272a] bg-[#18181c] text-zinc-100 shadow-2xl transition-all",
        selected && "border-emerald-500 ring-2 ring-emerald-500/40",
      )}
    >
      <NodeResizer minWidth={180} minHeight={120} isVisible={selected} lineClassName="!border-emerald-500" />
      <NodeFloatingToolbar nodeId={id} />
      <NodeHandles />

      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-[#27272a] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-3 rounded-[3px] bg-emerald-500 shrink-0" />
          <span className="truncate text-xs font-semibold text-zinc-100 select-none">
            {typed.label || c.nodeImage}
          </span>
        </div>

        <button
          type="button"
          onClick={deleteSelected}
          title="Delete node"
          className="flex size-5 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
        >
          <Trash2Icon className="size-3.5" />
        </button>
      </div>

      <div className="p-3">
        {typed.imageUrl && !showInput ? (
          <div
            onDoubleClick={() => setShowInput(true)}
            className="relative h-40 w-full overflow-hidden rounded-xl bg-black/40 flex items-center justify-center border border-[#2c2c34]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={typed.imageUrl}
              alt={typed.label || "Canvas Image"}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2.5 p-2 text-center">
            <ImageIcon className="size-7 text-zinc-500" />
            <span className="text-xs font-medium text-zinc-400">{c.nodeImagePlaceholder}</span>
            <input
              type="text"
              placeholder="https://example.com/image.png"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleApplyUrl()}
              className="w-full rounded-lg border border-[#2c2c34] bg-[#111116] px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-zinc-500 transition-colors"
            />
            <button
              type="button"
              onClick={handleApplyUrl}
              className="w-full rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
            >
              {c.nodeImageSave}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
ImageNode.displayName = "ImageNode";

export const DatabaseNode: FC<NodeProps> = memo(({ id, data, selected }) => {
  const { t } = useI18n();
  const c = t.canvasUI;
  const typed = data as unknown as CanvasNodeData;
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  const fields: DatabaseField[] = typed.fields || [
    { id: "1", name: "id", type: "UUID", isPk: true },
    { id: "2", name: "title", type: "VARCHAR(255)" },
  ];

  const handleAddField = useCallback(() => {
    const newField: DatabaseField = {
      id: `f_${Date.now()}`,
      name: "new_column",
      type: "TEXT",
    };
    updateNodeData(id, { fields: [...fields, newField] });
  }, [id, fields, updateNodeData]);

  return (
    <div
      className={cn(
        "group relative flex w-[260px] flex-col rounded-2xl border border-[#27272a] bg-[#18181c] text-zinc-100 shadow-2xl transition-all",
        selected && "border-blue-500 ring-2 ring-blue-500/40",
      )}
    >
      <NodeResizer minWidth={200} minHeight={120} isVisible={selected} lineClassName="!border-blue-500" />
      <NodeFloatingToolbar nodeId={id} />

      {/* Header bar matching exact screenshot design */}
      <div className="flex items-center justify-between border-b border-[#27272a] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-3 rounded-[3px] bg-blue-500 shrink-0" />
          <span className="truncate text-xs font-semibold text-zinc-100 select-none">
            {typed.label || c.nodeDbTitle}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleAddField}
            title={c.nodeDbAddCol}
            className="flex size-5 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-blue-400 transition-colors"
          >
            <PlusIcon className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={deleteSelected}
            title="Delete table"
            className="flex size-5 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
          >
            <Trash2Icon className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col p-2 gap-1">
        {fields.map((field) => (
          <div key={field.id} className="relative flex items-center justify-between px-3 py-1.5 text-xs font-mono rounded-lg hover:bg-zinc-800/40 transition-colors">
            <Handle
              type="target"
              position={Position.Left}
              id={`field-target-${field.id}`}
              className="!size-2.5 !border-2 !border-[#18181c] !bg-blue-500 hover:!scale-125 transition-transform !pointer-events-auto z-10"
              style={{ left: -8 }}
            />

            <div className="flex items-center gap-2">
              {field.isPk && (
                <span title="Primary Key">
                  <KeyIcon className="size-3 text-amber-400" />
                </span>
              )}
              <span className="font-semibold text-zinc-200">{field.name}</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-sans">{field.type}</span>

            <Handle
              type="source"
              position={Position.Right}
              id={`field-source-${field.id}`}
              className="!size-2.5 !border-2 !border-[#18181c] !bg-blue-500 hover:!scale-125 transition-transform !pointer-events-auto z-10"
              style={{ right: -8 }}
            />
          </div>
        ))}
      </div>
    </div>
  );
});
DatabaseNode.displayName = "DatabaseNode";

