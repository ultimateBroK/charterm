"use client";

import React from "react";
import {
  AlignHorizontalSpaceAroundIcon,
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  BoxSelectIcon,
  BrushIcon,
  GitCommitHorizontalIcon,
  Maximize2Icon,
  MinusIcon,
  MousePointer2Icon,
  MoveUpRightIcon,
  PercentIcon,
  PlusIcon,
  RulerIcon,
  SeparatorVerticalIcon,
  SlashIcon,
  SquareIcon,
  TrendingUpIcon,
  TypeIcon,
  WaypointsIcon,
} from "lucide-react";
import { type ChartDrawingTool } from "@auroragl/core";

export type DrawingToolGroupId =
  | "cursor"
  | "lines"
  | "zones"
  | "positions"
  | "annotation"
  | "measure";

export interface DrawingToolDef {
  id: ChartDrawingTool;
  labelVi: string;
  labelEn: string;
  shortcut?: string;
  Icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
}

export interface DrawingToolSection {
  titleVi: string;
  titleEn: string;
  tools: DrawingToolDef[];
}

export interface DrawingToolGroup {
  id: DrawingToolGroupId;
  groupLabelVi: string;
  groupLabelEn: string;
  defaultTool: ChartDrawingTool;
  sections: DrawingToolSection[];
}

export const TOOL_GROUPS: DrawingToolGroup[] = [
  {
    id: "cursor",
    groupLabelVi: "Con trỏ",
    groupLabelEn: "Cursor",
    defaultTool: "cursor",
    sections: [
      {
        titleVi: "ĐIỀU HƯỚNG",
        titleEn: "NAVIGATION",
        tools: [
          {
            id: "cursor",
            labelVi: "Con trỏ (Pan / Zoom)",
            labelEn: "Cursor (Pan / Zoom)",
            shortcut: "Esc",
            Icon: MousePointer2Icon,
          },
        ],
      },
    ],
  },
  {
    id: "lines",
    groupLabelVi: "Đường kẻ & Kênh giá",
    groupLabelEn: "Lines & Channels",
    defaultTool: "trendline",
    sections: [
      {
        titleVi: "ĐƯỜNG KẺ",
        titleEn: "LINES",
        tools: [
          {
            id: "trendline",
            labelVi: "Đường xu hướng",
            labelEn: "Trendline",
            shortcut: "Alt+T",
            Icon: TrendingUpIcon,
          },
          {
            id: "ray",
            labelVi: "Tia xu hướng",
            labelEn: "Ray",
            Icon: SlashIcon,
          },
          {
            id: "extended_line",
            labelVi: "Đường kéo dài",
            labelEn: "Extended line",
            Icon: Maximize2Icon,
          },
          {
            id: "arrow",
            labelVi: "Mũi tên chỉ hướng",
            labelEn: "Arrow",
            Icon: MoveUpRightIcon,
          },
          {
            id: "horizontal",
            labelVi: "Đường ngang",
            labelEn: "Horizontal line",
            shortcut: "Alt+L",
            Icon: MinusIcon,
            iconClass: "text-warn",
          },
          {
            id: "horizontal_ray",
            labelVi: "Tia ngang",
            labelEn: "Horizontal ray",
            Icon: GitCommitHorizontalIcon,
            iconClass: "text-warn",
          },
          {
            id: "vertical",
            labelVi: "Đường dọc",
            labelEn: "Vertical line",
            Icon: SeparatorVerticalIcon,
          },
          {
            id: "crossline",
            labelVi: "Đường chữ thập",
            labelEn: "Crossline",
            Icon: PlusIcon,
          },
        ],
      },
      {
        titleVi: "KÊNH GIÁ",
        titleEn: "CHANNELS",
        tools: [
          {
            id: "channel",
            labelVi: "Kênh giá song song",
            labelEn: "Parallel channel",
            shortcut: "Alt+C",
            Icon: AlignHorizontalSpaceAroundIcon,
            iconClass: "text-info",
          },
        ],
      },
    ],
  },
  {
    id: "zones",
    groupLabelVi: "Fibonacci & Vùng",
    groupLabelEn: "Fib & Zones",
    defaultTool: "fib_retracement",
    sections: [
      {
        titleVi: "FIBONACCI",
        titleEn: "FIBONACCI",
        tools: [
          {
            id: "fib_retracement",
            labelVi: "Fibonacci Thoái lui",
            labelEn: "Fib Retracement",
            shortcut: "Alt+F",
            Icon: PercentIcon,
            iconClass: "text-warn",
          },
        ],
      },
      {
        titleVi: "VÙNG & HÌNH KHỐI",
        titleEn: "ZONES & SHAPES",
        tools: [
          {
            id: "fvg_box",
            labelVi: "Vùng FVG / OB (CE 50%)",
            labelEn: "FVG / OB Zone (50% CE)",
            shortcut: "Alt+B",
            Icon: BoxSelectIcon,
            iconClass: "text-info",
          },
          {
            id: "rect",
            labelVi: "Hình chữ nhật",
            labelEn: "Rectangle",
            Icon: SquareIcon,
            iconClass: "text-info",
          },
        ],
      },
    ],
  },
  {
    id: "positions",
    groupLabelVi: "Kế hoạch lệnh (R:R)",
    groupLabelEn: "Positions (R:R)",
    defaultTool: "position_long",
    sections: [
      {
        titleVi: "KẾ HOẠCH LỆNH (R:R)",
        titleEn: "PROJECTION & R:R",
        tools: [
          {
            id: "position_long",
            labelVi: "Kế hoạch Long (R:R)",
            labelEn: "Long Position (R:R)",
            Icon: ArrowUpRightIcon,
            iconClass: "text-bull",
          },
          {
            id: "position_short",
            labelVi: "Kế hoạch Short (R:R)",
            labelEn: "Short Position (R:R)",
            Icon: ArrowDownRightIcon,
            iconClass: "text-bear",
          },
        ],
      },
    ],
  },
  {
    id: "annotation",
    groupLabelVi: "Vẽ tay & Ghi chú",
    groupLabelEn: "Draw & Annotate",
    defaultTool: "brush",
    sections: [
      {
        titleVi: "VẼ TỰ DO & ĐƯỜNG SÓNG",
        titleEn: "FREEHAND & PATH",
        tools: [
          {
            id: "brush",
            labelVi: "Bút vẽ tự do",
            labelEn: "Freehand Brush",
            Icon: BrushIcon,
            iconClass: "text-warn",
          },
          {
            id: "path",
            labelVi: "Đường đa điểm / Sóng",
            labelEn: "Multi-point Path",
            Icon: WaypointsIcon,
          },
        ],
      },
      {
        titleVi: "CHÚ THÍCH",
        titleEn: "ANNOTATION",
        tools: [
          {
            id: "text",
            labelVi: "Ghi chú văn bản",
            labelEn: "Text Note",
            shortcut: "Alt+N",
            Icon: TypeIcon,
          },
        ],
      },
    ],
  },
  {
    id: "measure",
    groupLabelVi: "Thước đo",
    groupLabelEn: "Measure",
    defaultTool: "measure",
    sections: [
      {
        titleVi: "ĐO LƯỜNG",
        titleEn: "MEASURE",
        tools: [
          {
            id: "measure",
            labelVi: "Thước đo giá & nến (Shift+Kéo)",
            labelEn: "Measure price & bars (Shift+Drag)",
            shortcut: "Shift",
            Icon: RulerIcon,
            iconClass: "text-info",
          },
        ],
      },
    ],
  },
];

export function getGroupTools(group: DrawingToolGroup): DrawingToolDef[] {
  return group.sections.flatMap((s) => s.tools);
}

export function findGroupByTool(tool: ChartDrawingTool): DrawingToolGroup | undefined {
  return TOOL_GROUPS.find((g) => getGroupTools(g).some((t) => t.id === tool));
}
