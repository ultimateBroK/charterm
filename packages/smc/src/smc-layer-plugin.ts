import { renderSessionBox } from "./primitives-killzone-boxes";
import type { ChartLayerContext, ChartLayerPlugin } from "@auroragl/core/types";

/**
 * Optional SMC / ICT session & killzone layer plugin (@auroragl/smc).
 * Renders session boxes, weekend break separators, and live halt projections.
 */
export function createSmcLayerPlugin(): ChartLayerPlugin {
  const renderBoxesPass = (
    context: ChartLayerContext,
    pass: "fill" | "overlay",
  ): void => {
    const { ctx, viewport, times, plotHeight, plotWidth, isDark, isZoomedOut, fastPass, boxes } = context;
    if (!boxes || boxes.length === 0) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();

    for (const b of boxes) {
      if (b.kind === "session") {
        renderSessionBox(
          ctx,
          b,
          viewport,
          times,
          plotHeight,
          plotWidth,
          pass,
          isDark,
          isZoomedOut,
          fastPass,
        );
      }
    }

    ctx.restore();
  };

  return {
    id: "auroragl:smc",
    handlesSessionBoxes: true,
    renderBackground(context) {
      renderBoxesPass(context, "fill");
    },
    renderOverlay(context) {
      renderBoxesPass(context, "overlay");
    },
  };
}
