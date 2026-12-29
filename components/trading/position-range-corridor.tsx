"use client";

import type { NamedExoticComponent } from "react";
import type { Mt5Position } from "@/lib/mt5/types";
import {
  PositionRangeCorridor as Corridor,
  type PositionRangeCorridorProps as CorridorProps,
} from "@charterm/ui";

export {
  computeEstimatedSlTpPnl,
  computePositionCorridor,
  formatEstimatedPnlUsd,
  type PositionCorridorMetrics,
} from "@charterm/ui";

// Preserve the host's full position contract for existing inline MT5 snapshots.
export type PositionRangeCorridorProps = Omit<CorridorProps, "position"> & { position: Mt5Position };
export const PositionRangeCorridor: NamedExoticComponent<PositionRangeCorridorProps> = Corridor;
