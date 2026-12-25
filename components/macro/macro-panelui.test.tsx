import React from "react";
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";

import { SessionOrbitalDial } from "./session-orbital-dial";
import { MacroPulseBar } from "./macro-pulse-bar";
import { SessionTimeline } from "@/components/desk/session-timeline";
import { CalendarTimeline, enrichEvents } from "@/components/desk/calendar-timeline";
import { I18nProvider } from "@/lib/i18n";

async function renderWithRouter(node: React.ReactElement) {
  const root = createRootRoute({ component: () => node });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: ["/macro"] }),
  });
  await router.load();
  return renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
}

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
  it("renders SessionOrbitalDial, SessionTimeline, and CalendarTimeline cleanly under SSR", async () => {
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
    expect(timelineHtml).toContain("sm:h-10");

    const nowMs = Date.parse("2026-12-15T14:00:00Z");
    const sampleEvents = enrichEvents(
      [
        {
          title: "Balance of Trade",
          currency: "JPY",
          at: "2026-12-15T23:50:00Z",
          impact: "high",
          previous: "-480.7B",
          forecast: "-602.1B",
        },
        {
          title: "Exports YoY",
          currency: "JPY",
          at: "2026-12-15T23:50:00Z",
          impact: "medium",
          previous: "28.5%",
          forecast: "15.1%",
        },
        {
          title: "NOPA Soybean Oil Stocks",
          currency: "USD",
          at: "2026-12-15T13:00:00Z",
          impact: "medium",
          previous: "1.171B",
          forecast: "1.287B",
          actual: "1.374B",
        },
      ],
      nowMs,
    );
    const timelineWithNewsHtml = renderToString(
      <SessionTimeline
        minuteOfDay={900}
        inspectedMinute={null}
        onInspectMinute={() => {}}
        todayEvents={[
          {
            title: "CAD Housing Starts",
            currency: "CAD",
            at: "2026-12-15T15:00:00Z",
            impact: "high",
            previous: "240K",
            forecast: "245K",
          },
        ]}
        baseDate={baseDate}
        hasLiveClock={true}
        isClosed={false}
      />,
    );
    expect(timelineWithNewsHtml).toContain("sm:h-10");
    expect(timelineWithNewsHtml).toContain("CAD Housing Starts");

    const calHtml = await renderWithRouter(
      <I18nProvider locale="en">
        <CalendarTimeline events={sampleEvents} nowMs={nowMs} emptyLabel="Empty" />
      </I18nProvider>,
    );
    expect(calHtml).toContain("Balance of Trade");
    expect(calHtml).toContain("×2");
    expect(calHtml).toContain("+0.09B");
    expect(calHtml).not.toContain("UTC+7 / UTC");
    const release = calHtml.match(/<li[^>]*id="cal-next"[^>]*>([\s\S]*?)<\/li>/)?.[1] ?? "";
    const details = release.match(/<button[^>]*>([\s\S]*?)<\/button>/)?.[1] ?? "";
    expect(details).toContain("Balance of Trade");
    expect(details).toContain("-480.7B");
    expect(details).toContain("-602.1B");
    expect(details).not.toContain("<a ");
    expect(release).toContain("Ask AI about JPY Balance of Trade");

    const emptyDay = await renderWithRouter(
      <I18nProvider locale="en">
        <CalendarTimeline
          events={sampleEvents}
          nowMs={nowMs}
          selectedDay="12/20/2026"
          onSelectDay={() => {}}
          emptyLabel="No releases"
        />
      </I18nProvider>,
    );
    expect(emptyDay).not.toContain("Balance of Trade");
    expect(emptyDay).toContain("No releases");
    expect(emptyDay).toContain("Show all days");

    const pulseHtml = await renderWithRouter(
      <I18nProvider locale="en">
        <MacroPulseBar
          activeTab="sessions"
          nowMs={nowMs}
          sessionData={null}
          todayEvents={sampleEvents}
          onRefresh={() => {}}
          chatQuery="test"
        />
      </I18nProvider>,
    );
    expect(pulseHtml).toContain("Balance of Trade");
    expect(pulseHtml).toContain("high");
    expect(pulseHtml).not.toContain("T1 ·");
  });

  it("does not announce an empty news calendar before a successful response", async () => {
    for (const calendarStatus of ["loading", "error", "ready"] as const) {
      const html = await renderWithRouter(
        <I18nProvider locale="en">
          <MacroPulseBar
            activeTab="calendar"
            nowMs={Date.parse("2026-12-15T14:00:00Z")}
            sessionData={null}
            todayEvents={[]}
            calendarStatus={calendarStatus}
            onRefresh={() => {}}
            chatQuery="test"
          />
        </I18nProvider>,
      );
      expect(html.includes("No high-impact events today")).toBe(calendarStatus === "ready");
      expect(html.includes("No high-impact news")).toBe(calendarStatus === "ready");
    }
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
      expect(src).toContain("FROSTED_COCKPIT_ISLAND");
    }

    const calendarSrc = readFileSync(
      join(process.cwd(), "components/desk/calendar-timeline.tsx"),
      "utf8",
    );
    expect(calendarSrc).toContain("md:overflow-y-auto");
    expect(calendarSrc).not.toContain("buildAgendaColumns");
    expect(calendarSrc).not.toContain("dark:bg-white/[0.025]");

    const pulseBarSrc = readFileSync(
      join(process.cwd(), "components/macro/macro-pulse-bar.tsx"),
      "utf8",
    );
    expect(pulseBarSrc).toContain("min-h-9 px-3 py-1");

    const dockSrc = readFileSync(
      join(process.cwd(), "components/desk/macro-calendar-dock.tsx"),
      "utf8",
    );
    expect(dockSrc).toContain("bg-transparent! dark:bg-transparent!");
  });

  it("enforces compact MobileBottomNav dock and locked-vs-scrollable boundaries across Macro views", () => {
    const railNavSrc = readFileSync(
      join(process.cwd(), "components/shell/rail-nav.tsx"),
      "utf8",
    );
    expect(railNavSrc).toContain("h-12 w-full justify-between gap-0 rounded-[18px] p-[2px]");
    expect(railNavSrc).toContain("h-11 gap-[2px] rounded-[15px]");

    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain('isMacro\n                  ? "overflow-hidden p-1.5"');

    const macroPageSrc = readFileSync(
      join(process.cwd(), "components/macro/macro-intelligence-page.tsx"),
      "utf8",
    );
    expect(macroPageSrc).toContain("flex flex-col flex-1 min-h-0 h-full overflow-hidden");

    const calendarPageSrc = readFileSync(
      join(process.cwd(), "components/desk/calendar-page.tsx"),
      "utf8",
    );
    expect(calendarPageSrc).toContain("hidden lg:block lg:overflow-y-auto");
    expect(calendarPageSrc).toContain('<Sheet side="bottom"');

    const calendarTimelineSrc = readFileSync(
      join(process.cwd(), "components/desk/calendar-timeline.tsx"),
      "utf8",
    );
    expect(calendarTimelineSrc).toContain("flex flex-col flex-1 min-h-0 overflow-y-auto");

    const sessionTimelineSrc = readFileSync(
      join(process.cwd(), "components/desk/session-timeline.tsx"),
      "utf8",
    );
    expect(sessionTimelineSrc).toContain("[--tl-left:3.25rem]");
    expect(sessionTimelineSrc).toContain('data-timeline-track="true"');

    const sessionsPageSrc = readFileSync(
      join(process.cwd(), "components/desk/sessions-page.tsx"),
      "utf8",
    );
    expect(sessionsPageSrc).toContain('role="tablist"');
    expect(sessionsPageSrc).toContain("lg:hidden");

    const correlationPageSrc = readFileSync(
      join(process.cwd(), "components/desk/correlation-page.tsx"),
      "utf8",
    );
    expect(correlationPageSrc).toContain("flex flex-col flex-1 min-h-0 h-full overflow-hidden");
    expect(correlationPageSrc).toContain("flex flex-col flex-1 min-h-0 overflow-y-auto md:overflow-hidden");
    expect(correlationPageSrc).toContain('className="max-w-none md:flex-1 md:min-h-0"');
  });

  it("prevents square border/ring clipping inside rounded list and frame containers", () => {
    const corrPanelSrc = readFileSync(
      join(process.cwd(), "components/desk/correlation-panel.tsx"),
      "utf8",
    );
    expect(corrPanelSrc).not.toContain('ring-1 ring-inset ring-foreground/60');
    expect(corrPanelSrc).not.toContain('variant={active ? "secondary" : "ghost"}');
    expect(corrPanelSrc).toContain("first:rounded-t-[11px] last:rounded-b-[11px]");

    const frameSrc = readFileSync(
      join(process.cwd(), "components/panelui/frame.tsx"),
      "utf8",
    );
    expect(frameSrc).toContain("first:rounded-t-[11px] last:rounded-b-[11px]");

    const calTimelineSrc = readFileSync(
      join(process.cwd(), "components/desk/calendar-timeline.tsx"),
      "utf8",
    );
    expect(calTimelineSrc).not.toContain("ring-1 ring-inset ring-primary/25");
  });
});
