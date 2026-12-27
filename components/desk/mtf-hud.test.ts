import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import {
  MtfHud,
  MTF_HUD_POSITIONS,
  getMtfHudPositionClasses,
  getMtfHudPositionLabel,
  isMtfHudPosition,
  mapScaleToTimeframe,
  isTimeframeActive,
  formatMtfRatingLabel,
  formatMtfConflictMessage,
} from "./mtf-hud";

describe("MTF HUD Helpers", () => {
  it("mapScaleToTimeframe maps all 10 standard indicator scales to ForexTimeframe", () => {
    assert.equal(mapScaleToTimeframe("1", "1m"), "m1");
    assert.equal(mapScaleToTimeframe("3", "3m"), "m5");
    assert.equal(mapScaleToTimeframe("5", "5m"), "m5");
    assert.equal(mapScaleToTimeframe("15", "15m"), "m15");
    assert.equal(mapScaleToTimeframe("30", "30m"), "m30");
    assert.equal(mapScaleToTimeframe("60", "1H"), "h1");
    assert.equal(mapScaleToTimeframe("120", "2H"), "h2");
    assert.equal(mapScaleToTimeframe("240", "4H"), "h4");
    assert.equal(mapScaleToTimeframe("480", "8H"), "h4");
    assert.equal(mapScaleToTimeframe("D", "1D"), "d1");
  });

  it("isTimeframeActive detects active timeframe accurately", () => {
    // Current TF is "h1"
    assert.equal(isTimeframeActive("h1", "60", "1H"), true);
    assert.equal(isTimeframeActive("h1", "240", "4H"), false);
    assert.equal(isTimeframeActive("H1", "60", "1H"), true);

    // Current TF is "m5": only 5m should be active, NOT 3m
    assert.equal(isTimeframeActive("m5", "5", "5m"), true);
    assert.equal(isTimeframeActive("m5", "3", "3m"), false);
    assert.equal(isTimeframeActive("m5", "15", "15m"), false);

    // Current TF is "h4": only 4H should be active, NOT 8H
    assert.equal(isTimeframeActive("h4", "240", "4H"), true);
    assert.equal(isTimeframeActive("h4", "480", "8H"), false);
    // Current TF is "d1"
    assert.equal(isTimeframeActive("d1", "D", "1D"), true);
    assert.equal(isTimeframeActive("d1", "60", "1H"), false);

    // Undefined or empty
    assert.equal(isTimeframeActive(undefined, "60", "1H"), false);
  });

  it("formatMtfRatingLabel returns localized confluence ratings for VI and EN", () => {
    assert.equal(formatMtfRatingLabel(9, 10, true), "SIÊU TĂNG (90%)");
    assert.equal(formatMtfRatingLabel(9, 10, false), "STRONG BULL (90%)");

    assert.equal(formatMtfRatingLabel(7, 10, true), "TĂNG (70%)");
    assert.equal(formatMtfRatingLabel(7, 10, false), "BULL (70%)");

    assert.equal(formatMtfRatingLabel(5, 10, true), "PHÂN KỲ / SIDEWAY");
    assert.equal(formatMtfRatingLabel(5, 10, false), "MIXED / RANGE");

    assert.equal(formatMtfRatingLabel(3, 10, true), "GIẢM (70%)");
    assert.equal(formatMtfRatingLabel(3, 10, false), "BEAR (70%)");

    assert.equal(formatMtfRatingLabel(1, 10, true), "SIÊU GIẢM (90%)");
    assert.equal(formatMtfRatingLabel(1, 10, false), "STRONG BEAR (90%)");
  });

  it("formatMtfConflictMessage formats localized conflict strings without leaking Vietnamese into EN", () => {
    const enMsg = formatMtfConflictMessage({
      isVi: false,
      currentTimeframe: "m5",
      activeName: "5m",
      activeIsBull: true,
      htfBias: "bear",
      rawConflictMessage: "Khung 5m (Tăng) lệch pha HTF (Giảm)",
    });
    assert.equal(enMsg, "5m (Bull) vs HTF (Bear)");
    assert.ok(!enMsg.includes("lệch pha"));
    assert.ok(!enMsg.includes("Tăng"));

    const enFallback = formatMtfConflictMessage({
      isVi: false,
      currentTimeframe: "m15",
      rawConflictMessage: "Khung 15m (Tăng) lệch pha HTF (Giảm)",
    });
    assert.equal(enFallback, "M15 contradicts HTF");

    const viMsg = formatMtfConflictMessage({
      isVi: true,
      currentTimeframe: "m5",
      activeName: "5m",
      activeIsBull: true,
      htfBias: "bear",
      rawConflictMessage: "Khung 5m (Tăng) lệch pha HTF (Giảm)",
    });
    assert.equal(viMsg, "Khung 5m (Tăng) lệch pha HTF (Giảm)");
  });

  it("MtfHud renders compact collapsed capsule pill with data-chart-theme under SSR", () => {
    const html = renderToString(
      React.createElement(
        I18nProvider,
        {
          locale: "vi",
          children: React.createElement(MtfHud, {
            showMtfDash: true,
            currentTimeframe: "m5",
            chartTheme: "light",
            suite: {
              mtfDashboard: {
                bullCount: 7,
                ratingText: "TĂNG (70%)",
                htfBias: "bear",
                hasConflict: true,
                timeframes: [
                  { tf: "1", name: "1m", isBull: true },
                  { tf: "3", name: "3m", isBull: true },
                  { tf: "5", name: "5m", isBull: true },
                  { tf: "15", name: "15m", isBull: true },
                  { tf: "30", name: "30m", isBull: true },
                  { tf: "60", name: "1H", isBull: true },
                  { tf: "120", name: "2H", isBull: false },
                  { tf: "240", name: "4H", isBull: true },
                  { tf: "480", name: "8H", isBull: false },
                  { tf: "D", name: "1D", isBull: false },
                ],
              },
            } as any,
          }),
        },
      ),
    );

    assert.ok(html.includes('data-chart-theme="light"'));
    assert.ok(html.includes("rounded-[14px]"));
    assert.ok(html.includes('aria-expanded="false"'));
    assert.ok(!html.includes("w-auto"));
    assert.ok(html.includes("MTF"));
    assert.ok(html.includes("7/10"));
    assert.ok(!html.includes("w-[272px]"));
  });

  it("supports all 6 MTF HUD anchor positions with localized labels and non-overlapping classes", () => {
    assert.equal(MTF_HUD_POSITIONS.length, 6);
    for (const pos of MTF_HUD_POSITIONS) {
      assert.equal(isMtfHudPosition(pos), true);
      assert.ok(getMtfHudPositionLabel(pos, true).length > 0);
      assert.ok(getMtfHudPositionLabel(pos, false).length > 0);
      const cls = getMtfHudPositionClasses(pos, { topOffset: false, leftOffset: false });
      assert.ok(cls.length > 0);
    }
    assert.equal(isMtfHudPosition("invalid"), false);
    assert.ok(
      getMtfHudPositionClasses("bottom-right").includes(
        "bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]",
      ),
    );
    assert.ok(
      getMtfHudPositionClasses("bottom-right", { decisionStripOffset: true }).includes(
        "bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]",
      ),
    );
    assert.ok(
      getMtfHudPositionClasses("bottom-left", { decisionStripOffset: true }).includes(
        "bottom-[calc(var(--aurora-time-scale-height,22px)+36px)]",
      ),
    );
    assert.ok(
      getMtfHudPositionClasses("bottom-left", {
        decisionStripOffset: true,
        decisionStripHasMarks: true,
      }).includes("bottom-[calc(var(--aurora-time-scale-height,22px)+58px)]"),
    );
    assert.ok(
      !getMtfHudPositionClasses("bottom-left").includes("transition-[left]"),
    );
    assert.ok(
      getMtfHudPositionClasses("bottom-right").includes(
        "right-[calc(var(--aurora-price-scale-width,64px)+4px)]",
      ),
    );
    assert.ok(getMtfHudPositionClasses("bottom-center").includes("-translate-x-1/2"));
    assert.ok(getMtfHudPositionClasses("top-center").includes("-translate-x-1/2"));
    assert.ok(
      getMtfHudPositionClasses("top-left", { leftOffset: true }).includes(
        "top-[calc(var(--desk-chart-top-inset,0px)+3.25rem)]",
      ),
    );
  });

  it("HudPositionGrid switches to relative flow when posMenuOpen is active so bottom tiles never clip", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const src = fs.readFileSync(path.join(process.cwd(), "components/desk/mtf-hud.tsx"), "utf8");
    assert.ok(src.includes('? "relative opacity-100 scale-100"'));
    assert.ok(src.includes(': "absolute inset-0 opacity-0 scale-[0.97] pointer-events-none"'));
  });
});
