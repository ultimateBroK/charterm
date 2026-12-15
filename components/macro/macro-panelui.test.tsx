import React from "react";
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";

import { SessionOrbitalDial } from "./session-orbital-dial";
import { SessionTimeline } from "@/components/desk/session-timeline";

const MACRO_UI_FILES = [
  "components/macro/macro-pulse-bar.tsx",
  "components/macro/session-orbital-dial.tsx",
  "components/desk/calendar-page.tsx",
  "components/desk/macro-calendar-dock.tsx",
  "components/desk/calendar-timeline.tsx",
  "components/desk/sessions-page.tsx",
  "components/desk/session-timeline.tsx",
  "components/desk/correlation-page.tsx",
  "components/desk/correlation-panel.tsx",
] as const;

describe("Macro hub PanelUI & readability guards", () => {
  it("renders SessionOrbitalDial and SessionTimeline cleanly under SSR", () => {
    const baseDate = new Date("2026-12-15T15:00:00Z");
    const dialHtml = renderToString(
      <SessionOrbitalDial
        minuteOfDay={900}
        inspectedMinute={null}
        baseDate={baseDate}
        newsPins={[]}
        isClosed={false}
        hasLiveClock={true}
        activeLabel="NY AM"
        remainingMins={53}
        isVi={false}
      />,
    );
    expect(dialHtml).toContain("Liquidity");
    expect(dialHtml).toContain("NY AM");

    const timelineHtml = renderToString(
      <SessionTimeline
        minuteOfDay={900}
        inspectedMinute={null}
        onInspectMinute={() => {}}
        newsPins={[]}
        todayEvents={[]}
        baseDate={baseDate}
        hasLiveClock={true}
        isClosed={false}
      />,
    );
    expect(timelineHtml).toContain('data-variant="line"');
    expect(timelineHtml).toContain('data-slot="slider-step"');
  });

  it("uses PanelUI Frame, Badge, and rounded-2xl shells without micro sub-10px typography or hardcoded palette colors", () => {
    const microFontRe = /text-\[(8|8\.5|9|9\.5)px\]/;
    const paletteRe =
      /\b(bg|text|border|ring)-(emerald|amber|rose|red|green|blue|sky|cyan|indigo|violet|purple|zinc|slate)-[0-9]+/;

    for (const rel of MACRO_UI_FILES) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(microFontRe.test(src), `Found sub-10px text in ${rel}`).toBe(false);
      expect(paletteRe.test(src), `Found hardcoded Tailwind palette class in ${rel}`).toBe(false);
    }

    for (const frameHost of [
      "components/macro/macro-pulse-bar.tsx",
      "components/desk/macro-calendar-dock.tsx",
      "components/desk/sessions-page.tsx",
      "components/desk/correlation-page.tsx",
      "components/desk/correlation-panel.tsx",
    ]) {
      const src = readFileSync(join(process.cwd(), frameHost), "utf8");
      expect(src).toContain("@/components/panelui/frame");
      expect(src).toContain("rounded-2xl");
      expect(src).toContain("bg-background dark:bg-background");
    }

    const calendarSrc = readFileSync(
      join(process.cwd(), "components/desk/calendar-timeline.tsx"),
      "utf8",
    );
    expect(calendarSrc).toContain("md:overflow-y-auto");
    expect(calendarSrc).not.toContain("buildAgendaColumns");
  });
});
