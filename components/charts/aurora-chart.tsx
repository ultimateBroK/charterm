"use client";

import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { useI18n } from "@/lib/i18n";
import { computeCountdownState } from "@/lib/forex/use-candle-countdown";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { createSessionLayerPlugin } from "@auroragl/sessions";
import { useAuroraChartController, type AuroraChartReactProps } from "@auroragl/react";
import { AuroraDrawingToolbar } from "./aurora/drawing-toolbar";
import { AuroraChartOverlays } from "./aurora/aurora-chart-overlays";

export { normalizeCandles } from "@auroragl/core";

const DEFAULT_SESSION_LAYERS = [createSessionLayerPlugin()];

export const AuroraChart = memo(function AuroraChart({
  hideBottomLegend = false, ...props
}: AuroraChartReactProps<ReactNode> & { hideBottomLegend?: boolean }) {
  const { resolvedTheme } = useTheme();
  const { locale } = useI18n();
  const tz = useDisplayTimezone();
  const { resolvedProps, rt, actions, pointer, scheduleHudDraw, toolbarSlotProps,
    renderToolbar, className, enableDrawingTools, fitContainerHeight } = useAuroraChartController({
    ...props,
    isDark: props.isDark ?? (resolvedTheme !== "light"),
    locale: props.locale ?? (locale === "vi" ? "vi" : "en"),
    timeZone: props.timeZone ?? tz.iana,
    layers: props.layers ?? DEFAULT_SESSION_LAYERS,
    countdownProvider: props.countdownProvider ?? ((target) => {
      const { countdownStr, isClosed } = computeCountdownState(target.timeframe, target.symbol, {
        ignoreHolidayClosed: target.ignoreHolidayClosed,
        source: target.source,
      });
      return { countdownStr, isClosed };
    }),
  });
  const { calculatedHeight, theme } = rt;
  const rootRef = useRef<HTMLDivElement>(null);
  const initialPriceScaleW = rt.getPriceScaleWidth(1024);

  useEffect(() => {
    const canvasHost = rootRef.current?.closest<HTMLElement>('[data-slot="desk-chart-canvas"]');
    if (!canvasHost) return;
    canvasHost.style.setProperty("--aurora-price-scale-width", `${initialPriceScaleW}px`);
    canvasHost.style.setProperty("--aurora-time-scale-height", `${rt.timeScaleHeight}px`);
    return () => {
      canvasHost.style.removeProperty("--aurora-price-scale-width");
      canvasHost.style.removeProperty("--aurora-time-scale-height");
    };
  }, [initialPriceScaleW, rt.timeScaleHeight]);

  return (
    <div
      ref={rootRef}
      data-aurora-root=""
      className={cn(
        "@container/aurora relative flex w-full select-none flex-col sm:flex-row overflow-hidden rounded-none font-sans [contain:layout_style]",
        fitContainerHeight && "h-full min-h-0",
        className,
      )}
      style={
        {
          height: fitContainerHeight ? "100%" : calculatedHeight,
          backgroundColor: theme.background,
          "--aurora-price-scale-width": `${initialPriceScaleW}px`,
          "--aurora-time-scale-height": `${rt.timeScaleHeight}px`,
        } as CSSProperties
      }
    >
      {enableDrawingTools &&
        (renderToolbar ? renderToolbar(toolbarSlotProps) : <AuroraDrawingToolbar {...toolbarSlotProps} />)}

      <AuroraChartOverlays
        props={resolvedProps}
        rt={rt}
        actions={actions}
        pointer={pointer}
        scheduleHudDraw={scheduleHudDraw}
        hideBottomLegend={hideBottomLegend}
      />
    </div>
  );
});
