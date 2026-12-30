"use client";

import type { AuroraToolbarSlotProps } from "@auroragl/react";
import type { ChartDrawingTool } from "@auroragl/core";

const QUICK_TOOLS: Array<{ id: ChartDrawingTool; label: string }> = [
  { id: "cursor", label: "Cursor" },
  { id: "trendline", label: "Trendline" },
  { id: "horizontal", label: "H-Line" },
  { id: "fvg_box", label: "Zone" },
  { id: "fib_retracement", label: "Fib" },
  { id: "measure", label: "Measure" },
];

/**
 * Standalone, zero-dependency drawing toolbar styled via CSS custom properties (`--aurora-*`).
 * Import `@auroragl/ui/tokens.css` (or define `--aurora-*` on `:root`).
 */
export function AuroraToolbar({
  isOpen,
  onToggleOpen,
  activeTool,
  onSelectTool,
  magnetMode,
  onCycleMagnet,
  canUndo,
  onUndo,
  hasDrawings,
  onClearDrawings,
}: AuroraToolbarSlotProps) {
  return (
    <div
      data-slot="aurora-ui-toolbar"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: 6,
        background: "var(--aurora-surface, rgba(14,17,23,0.88))",
        borderRight: "1px solid var(--aurora-border, rgba(148,163,184,0.16))",
        color: "var(--aurora-text, #f8fafc)",
        fontSize: 11,
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close drawing toolbar" : "Open drawing toolbar"}
        style={{
          padding: "4px 6px",
          borderRadius: 6,
          border: "1px solid var(--aurora-border, rgba(148,163,184,0.2))",
          background: "transparent",
          color: "inherit",
          cursor: "pointer",
        }}
      >
        {isOpen ? "×" : "Draw"}
      </button>

      {isOpen && (
        <>
          {QUICK_TOOLS.map((t) => {
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTool(t.id)}
                style={{
                  padding: "4px 6px",
                  borderRadius: 6,
                  border: `1px solid ${active ? "var(--aurora-accent, #38bdf8)" : "var(--aurora-border, rgba(148,163,184,0.16))"}`,
                  background: active ? "rgba(56, 189, 248, 0.14)" : "transparent",
                  color: "inherit",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                {t.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onCycleMagnet}
            style={{
              padding: "4px 6px",
              borderRadius: 6,
              border: "1px solid var(--aurora-border, rgba(148,163,184,0.16))",
              background: "transparent",
              color: "var(--aurora-text-muted, #94a3b8)",
              cursor: "pointer",
            }}
          >
            Mag: {magnetMode}
          </button>
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              style={{
                padding: "4px 6px",
                borderRadius: 6,
                border: "1px solid var(--aurora-border, rgba(148,163,184,0.16))",
                background: "transparent",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              Undo
            </button>
          )}
          {hasDrawings && (
            <button
              type="button"
              onClick={onClearDrawings}
              style={{
                padding: "4px 6px",
                borderRadius: 6,
                border: "1px solid var(--aurora-border, rgba(148,163,184,0.16))",
                background: "transparent",
                color: "var(--aurora-bear, #f43f5e)",
                cursor: "pointer",
              }}
            >
              Clear
            </button>
          )}
        </>
      )}
    </div>
  );
}
