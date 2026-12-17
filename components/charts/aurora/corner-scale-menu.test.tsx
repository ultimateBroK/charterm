import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { AuroraCornerScaleMenu } from "./corner-scale-menu";
import { clampContextMenuPosition } from "./aurora-chart-context-menu";
import { formatScaledPrice } from "@auroragl/core";

const noop = () => {};

const baseTheme = {
  isDark: true,
  scaleBackground: "#0b0e14",
  scaleText: "#94a3b8",
};

describe("AuroraCornerScaleMenu & price scale controls", () => {
  it("renders a single hexagon corner settings trigger instead of cramped %/Log buttons", () => {
    const html = renderToString(
      <AuroraCornerScaleMenu
        theme={baseTheme}
        isVi={false}
        effectivePriceScale={{ mode: "normal", autoScale: true, invertScale: false }}
        isManualYScale={false}
        isAwayFromLive={false}
        updatePriceScale={noop}
        handleResetAutoYOnly={noop}
        handleResetScale={noop}
        handleJumpToLive={noop}
        onOpenChartSettings={noop}
      />,
    );

    expect(html).toContain('data-aurora-corner-scale="true"');
    expect(html).toContain('data-aurora-scale-trigger="true"');
    expect(html).toContain('aria-label="Price scale settings"');
    expect(html).toContain("<svg");
    expect(html).not.toContain(">Log<");
    expect(html).not.toContain(">%<");
    expect(html).not.toContain("text-primary");
  });

  it("highlights the corner trigger with text-primary when a non-default scale override is active", () => {
    const html = renderToString(
      <AuroraCornerScaleMenu
        theme={baseTheme}
        isVi={true}
        effectivePriceScale={{ mode: "indexedTo100", autoScale: true, invertScale: false }}
        isManualYScale={false}
        isAwayFromLive={false}
        updatePriceScale={noop}
        handleResetAutoYOnly={noop}
        handleResetScale={noop}
        handleJumpToLive={noop}
      />,
    );

    expect(html).toContain('aria-label="Tùy chọn trục giá"');
    expect(html).toContain("text-primary");
  });

  it("formats scaled price labels across normal, percentage, indexedTo100, and logarithmic modes", () => {
    expect(formatScaledPrice(2650.5, 2, "normal", 2600)).toBe("2650.50");
    expect(formatScaledPrice(2650.5, 2, "logarithmic", 2600)).toBe("2650.50");
    expect(formatScaledPrice(110, 2, "percentage", 100)).toBe("+10.00%");
    expect(formatScaledPrice(95, 2, "percentage", 100)).toBe("-5.00%");
    expect(formatScaledPrice(105.25, 2, "indexedTo100", 100)).toBe("105.25");
  });

  it("uses frosted translucent Menu surface and wires all scale modes, reset, and chart settings", () => {
    const src = readFileSync(join(import.meta.dir, "corner-scale-menu.tsx"), "utf-8");
    const pointerSrc = readFileSync(
      join(process.cwd(), "packages/react/src/use-aurora-pointer-events.ts"),
      "utf-8",
    );

    expect(src).toContain("backdrop-blur-xl");
    expect(src).not.toContain("data-chart-theme");
    expect(src).toContain("bg-popover/76 dark:bg-popover/62");
    expect(src).toContain("Auto (fits data to screen)");
    expect(src).toContain("Invert scale");
    expect(src).toContain("Regular");
    expect(src).toContain("Percent");
    expect(src).toContain("Indexed to 100");
    expect(src).toContain("Logarithmic");
    expect(src).toContain("Reset chart view");
    expect(src).toContain("More settings...");
    expect(pointerSrc).toContain('e.key.toLowerCase() === "i"');
    expect(pointerSrc).toContain('e.key.toLowerCase() === "p"');
  });

  it("clamps right-click context menu strictly inside chart bounds without clipping bottom/right items", () => {
    // Near bottom-right corner of chart: menu must flip left and upward inside chart bounds
    const bottomRight = clampContextMenuPosition({
      anchorX: 780,
      anchorY: 470,
      menuWidth: 232,
      menuHeight: 410,
      bounds: { left: 100, top: 50, width: 700, height: 450 },
      viewport: { width: 1280, height: 800 },
    });
    expect(bottomRight.left).toBeLessThanOrEqual(100 + 700 - 8 - 232);
    expect(bottomRight.left).toBeGreaterThanOrEqual(108);
    expect(bottomRight.top).toBeLessThanOrEqual(50 + 450 - 8 - 410);
    expect(bottomRight.top).toBeGreaterThanOrEqual(58);

    // Compact chart shorter than full menu height: clamps maxHeight so scrolling keeps items unclipped
    const compactPane = clampContextMenuPosition({
      anchorX: 250,
      anchorY: 200,
      menuWidth: 232,
      menuHeight: 420,
      bounds: { left: 0, top: 0, width: 500, height: 260 },
      viewport: { width: 1280, height: 800 },
    });
    expect(compactPane.top).toBe(8);
    expect(compactPane.maxHeight).toBe(244);

    // Context menu portals to document.body (UI theme) rather than trapping inside light chart wrapper
    const ctxSrc = readFileSync(join(import.meta.dir, "aurora-chart-context-menu.tsx"), "utf-8");
    expect(ctxSrc).toContain("createPortal(menuNode, document.body)");
    expect(ctxSrc).toContain("overflow-y-auto");
  });
});
