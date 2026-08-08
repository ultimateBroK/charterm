"use client";

import React, { type FC, memo, useState, useCallback, useRef } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react";
import { XIcon } from "lucide-react";
import { useCanvasStore } from "../canvas-store";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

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
  const [isHovered, setIsHovered] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Compute smooth bezier curve path
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setEditing(true);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    },
    [],
  );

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

  const strokeColor = selected || isHovered ? "#3b82f6" : (style.stroke || "#3b82f6");
  const showBadge = selected || isHovered || editing || (typeof label === "string" && label.trim().length > 0);

  return (
    <g
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group cursor-pointer"
    >
      {/* Invisible wider hit area for easy hovering and clicking */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={24}
        className="cursor-pointer"
      />

      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          strokeDasharray: style.strokeDasharray ?? "7 5",
          strokeWidth: selected || isHovered ? 3.5 : (style.strokeWidth || 2.5),
          stroke: strokeColor,
          transition: "stroke-width 0.15s, stroke 0.15s",
          ...style,
        }}
      />

      {/* Floating edge label badge & delete button */}
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: "all",
          }}
          className={cn(
            "nodrag nopan flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#18181c] px-2.5 py-1 shadow-2xl transition-all text-xs font-semibold text-zinc-100 backdrop-blur-md",
            showBadge ? "opacity-100 scale-100" : "opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto",
          )}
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
              className="w-20 bg-transparent text-xs font-bold outline-none border-b border-blue-500 text-zinc-100 px-1"
            />
          ) : (
            <span
              onDoubleClick={handleDoubleClick}
              className="cursor-pointer select-none text-[11px] font-medium tracking-tight text-zinc-300 hover:text-blue-400 px-1"
              title="Double click to edit label"
            >
              {typeof label === "string" && label.trim().length > 0 ? label : "Connection"}
            </span>
          )}

          <button
            type="button"
            onClick={handleDelete}
            title="Delete connection (Delete key)"
            className="flex size-4 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400 transition-colors cursor-pointer"
          >
            <XIcon className="size-3" />
          </button>
        </div>
      </EdgeLabelRenderer>
    </g>
  );
});

ButtonEdge.displayName = "ButtonEdge";

