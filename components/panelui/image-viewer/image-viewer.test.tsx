import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  coverSize,
  dragFade,
  dragIntent,
  dragScale,
  fitContain,
  fitWithin,
  focalTranslation,
  hitsRect,
  normalizeWheelDelta,
  panBound,
  panRange,
  rubberBandClamp,
  shouldDismiss,
  snapPage,
} from "./geometry";
import { ImageViewer } from "./index";

describe("PanelUI ImageViewer geometry & SSR", () => {
  it("computes fitContain, fitWithin, and coverSize accurately", () => {
    const contained = fitContain({ width: 1600, height: 800 }, { width: 800, height: 800 });
    expect(contained).toEqual({ x: 0, y: 200, width: 800, height: 400 });

    const within = fitWithin({ width: 1600, height: 800 }, { x: 20, y: 40, width: 800, height: 800 });
    expect(within).toEqual({ x: 20, y: 240, width: 800, height: 400 });

    const covered = coverSize({ width: 1600, height: 800 }, { width: 400, height: 400 });
    expect(covered).toEqual({ width: 800, height: 400 });
  });

  it("computes zoom pan bounds, asymmetric panRange, focal translation, and rubber-band clamping", () => {
    expect(panBound(600, 1, 1000)).toBe(0);
    expect(panBound(600, 2, 1000)).toBe(100);
    expect(panRange(200, 600, 1, 1000)).toEqual({ min: 0, max: 0 });
    expect(panRange(200, 600, 2, 1000)).toEqual({ min: -100, max: 100 });
    // Asymmetric vertical padding (topPad=64, bottomPad=84, viewport=900)
    const asym = panRange(64, 752, 2.5, 900);
    expect(asym).toEqual({ min: -480, max: 500 });
    // Top edge at max pan (440 + 500 - 940 === 0) and bottom edge at min pan (440 - 480 + 940 === 900)
    const center = 64 + 752 / 2;
    const half = (752 * 2.5) / 2;
    expect(center + asym.max - half).toBe(0);
    expect(center + asym.min + half).toBe(900);

    expect(normalizeWheelDelta(100, 0)).toBe(100);
    expect(normalizeWheelDelta(3, 1)).toBe(48);
    expect(normalizeWheelDelta(-1, 2)).toBe(-240);
    expect(normalizeWheelDelta(500, 0)).toBe(240);

    expect(focalTranslation(100, 50, 1, 2)).toBe(0);
    expect(rubberBandClamp(50, -100, 100, 400)).toBe(50);
    expect(rubberBandClamp(200, -100, 100, 400)).toBeGreaterThan(100);
    expect(rubberBandClamp(200, -100, 100, 400)).toBeLessThan(200);
  });

  it("classifies dragIntent, snapPage, shouldDismiss, dragFade, dragScale, and hitsRect", () => {
    expect(dragIntent(0, 0, 3)).toBe("undecided");
    expect(dragIntent(40, 10, 3)).toBe("page");
    expect(dragIntent(40, 10, 1)).toBe("dismiss");
    expect(dragIntent(10, 40, 3)).toBe("dismiss");

    expect(snapPage(-900, 0, 0, 4, 1000)).toBe(1);
    expect(snapPage(-3000, 0, 0, 4, 1000)).toBe(1); // capped at 1 page per flick

    expect(shouldDismiss(130, 0)).toBe(true);
    expect(shouldDismiss(60, 0)).toBe(false);
    expect(shouldDismiss(80, 300)).toBe(true);
    expect(shouldDismiss(80, -600)).toBe(false); // thrown back towards centre

    expect(dragFade(0, 800)).toBe(1);
    expect(dragFade(800, 800)).toBeCloseTo(0.15, 5);
    expect(dragScale(0, 800)).toBe(1);
    expect(dragScale(800, 800)).toBeCloseTo(0.8, 5);

    const rect = { x: 100, y: 100, width: 200, height: 100 };
    expect(hitsRect(200, 150, rect, 1, 0, 0)).toBe(true);
    expect(hitsRect(50, 150, rect, 1, 0, 0)).toBe(false);
    expect(hitsRect(50, 150, rect, 2, 0, 0)).toBe(true);
  });

  it("renders ImageViewer and ImageViewer.Trigger safely under SSR", () => {
    const html = renderToString(
      <ImageViewer>
        <ImageViewer.Trigger src="/images/sample.png" alt="Sample diagram" caption="Diagram caption" />
      </ImageViewer>,
    );
    expect(html).toContain('data-slot="image-viewer-trigger"');
    expect(html).toContain("/images/sample.png");
    expect(html).not.toContain('data-slot="image-viewer"');
  });

  it("maintains StrictMode remount safety, capture-phase keydown isolation, z-index hierarchy, and controls", () => {
    const src = readFileSync(
      join(process.cwd(), "components/panelui/image-viewer/index.tsx"),
      "utf8",
    );
    expect(src).toContain("prevOpenRef.current = null");
    expect(src).toContain("window.addEventListener('keydown', onKeyDown, true)");
    expect(src).toContain("stopImmediatePropagation()");
    expect(src).toContain("onPointerCancel={onPointerCancel}");
    expect(src).not.toContain("onPointerCancel={onPointerUp}");
    expect(src).toContain("z-[100]");
    expect(src).toContain('aria-label="Phóng to"');
    expect(src).toContain('aria-label="Thu nhỏ"');
    expect(src).toContain('aria-label="Ảnh trước"');
    expect(src).toContain('aria-label="Ảnh tiếp theo"');
    expect(src).toContain("panRange");
    expect(src).toContain("topPad");
    expect(src).toContain("bottomPad");
    expect(src).toContain("captionRef");
    expect(src).toContain("CLOSE_TRANSITION");
    expect(src).toContain("lastFrameLayoutRef");
    expect(src).toContain("clipPath");
    expect(src).toContain("data-[viewer-hidden]:pointer-events-none");
    expect(src).not.toContain("setChromeInteractive");

    const slideDeckSrc = readFileSync(
      join(process.cwd(), "components/blog/slide-deck.tsx"),
      "utf8",
    );
    expect(slideDeckSrc).toContain("z-[80]");
    expect(slideDeckSrc).not.toContain("z-[99999]");
  });
});
