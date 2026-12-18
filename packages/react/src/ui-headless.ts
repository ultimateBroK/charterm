/**
 * Headless UI slot contracts and React controller types for @auroragl/react & @auroragl/ui.
 * Zero host (PanelUI, i18n, theme-provider) dependencies.
 */

import type { AuroraLocale } from "@auroragl/core";
import type { ChartDrawing, ChartDrawingTool, MagnetMode } from "@auroragl/core";
import type { AuroraChartProps } from "@auroragl/core";

export interface AuroraToolbarSlotProps {
  isOpen: boolean;
  locale: AuroraLocale;
  onToggleOpen: () => void;
  activeTool: ChartDrawingTool;
  onSelectTool: (tool: ChartDrawingTool) => void;
  magnetMode: MagnetMode;
  onCycleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInDrawingMode: () => void;
  hideAllDrawings: boolean;
  onToggleHideAllDrawings: () => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo: boolean;
  onRedo: () => void;
  hasDrawings: boolean;
  onClearDrawings: () => void;
  isDark: boolean;
  decimals: number;
  defaultColor: string | null;
  onDefaultColorChange: (color: string | null) => void;
  selectedDrawingId: string | null;
  selectedDrawing: ChartDrawing | null;
  selectedDrawingIds?: string[];
  selectedDrawings?: ChartDrawing[];
  allDrawings: ChartDrawing[];
  autoEditLabelId: string | null;
  onClearAutoEditLabelId: () => void;
  onSelectDrawingFromManager: (id: string, toggle?: boolean) => void;
  onUpdateDrawingById: (id: string, patch: Partial<ChartDrawing>) => void;
  onReorderDrawing: (id: string, dir: "front" | "back") => void;
  onReorderSelectedDrawings?: (dir: "front" | "back") => void;
  onDeleteDrawingById: (id: string) => void;
  onExportDrawings: () => Promise<boolean>;
  onImportDrawings: (rawJson: string) => { ok: boolean; count: number };
  onUpdateSelectedDrawing: (patch: Partial<ChartDrawing>) => void;
  onCloneSelected: () => void;
  onDeleteSelected: () => void;
  drawingCount: number;
  statusMessage: string;
  hideFloatingTriggers: boolean;
  onSideDrawerOpenChange?: (open: boolean) => void;
}

export type AuroraChartReactProps<TNode = unknown> = AuroraChartProps & {
  /** Custom drawing toolbar slot renderer (overrides default toolbar UI; return null to hide) */
  renderToolbar?: (slotProps: AuroraToolbarSlotProps) => TNode;
};
