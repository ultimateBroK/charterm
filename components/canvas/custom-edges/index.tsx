"use client";

import React, { type FC, memo, useState, useCallback, useRef } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from "@xyflow/react";
import { XIcon } from "lucide-react";
import { useCanvasStore } from "../canvas-store";
import { useI18n } from "@/lib/i18n";

export const ButtonEdge: FC<EdgeProps> = memo(({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  label,
  selected,
}) => {
  const { t } = useI18n();
  const c = t.canvasUI;

  const deleteEdge = useCanvasStore((s) => s.deleteEdge);
  const updateEdgeData = useCanvasStore((s) => s.updateEdgeData);

  const [editing, setEditing] = useState(false);
  const [edgeLabelText, setEdgeLabelText] = useState(typeof label === "string" ? label : "");
  const inputRef = useRef<HTMLInputElement>(null);

  // Compute edge path
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 16,
  });

  const handleDoubleClick = useCallback(() => {
    setEditing(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, []);

  const commitLabelEdit = useCallback(() => {
    setEditing(false);
    updateEdgeData(id, { label: edgeLabelText });
  }, [id, edgeLabelText, updateEdgeData]);

  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      deleteEdge(id);
    },
    [id, deleteEdge],
  );

  return (
    <>
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          strokeWidth: selected ? 3 : style.strokeWidth || 2,
          stroke: selected ? "#10b981" : style.stroke || "#10b981",
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: "all",
          }}
          className="nodrag nopan flex items-center gap-1.5 rounded-xl border border-border/80 bg-card/95 px-2.5 py-1 shadow-md transition-all text-xs font-semibold text-foreground hover:scale-105"
        >
          {editing ? (
            <input
              ref={inputRef}
              type="text"
              value={edgeLabelText}
              onChange={(e) => setEdgeLabelText(e.target.value)}
              onBlur={commitLabelEdit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitLabelEdit();
                if (e.key === "Escape") setEditing(false);
              }}
              className="w-20 bg-transparent text-xs font-bold outline-none border-b border-emerald-500 text-foreground"
            />
          ) : (
            <span
              onDoubleClick={handleDoubleClick}
              className="cursor-pointer select-none text-[11px] font-bold tracking-tight text-foreground/90 hover:text-emerald-500"
              title={c.edgeEditTooltip}
            >
              {label ? (typeof label === "string" ? label : "") : c.edgeLabelDefault}
            </span>
          )}

          <button
            type="button"
            onClick={handleDelete}
            title={c.edgeDeleteTooltip}
            className="flex size-4 items-center justify-center rounded-full text-muted-foreground hover:bg-rose-500/20 hover:text-rose-500 transition-colors"
          >
            <XIcon className="size-3" />
          </button>
        </div>
      </EdgeLabelRenderer>
    </>
  );
});

ButtonEdge.displayName = "ButtonEdge";
