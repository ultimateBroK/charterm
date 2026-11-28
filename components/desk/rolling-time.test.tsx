import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { DurationFlow, TimeFlow } from "./rolling-time";

describe("TimeFlow & DurationFlow", () => {
  it("renders HH:MM:SS with rolling digit columns and accessible text", () => {
    const html = renderToString(<TimeFlow time="09:05:42" />);

    expect(html).toContain("<span class=\"sr-only\">09:05:42</span>");
    expect(html).toContain("items-center");
    expect(html).not.toContain("items-baseline");
    expect(html).toContain("leading-none");
    expect(html).toContain('data-digit="9"');
    expect(html).toContain('data-digit="4"');
    expect(html).toContain("transform:translateY(0%)");
    expect(html).not.toContain("translateY(calc(");
    expect(html).toContain("lining-nums");
    expect(html).not.toContain("py-px");
  });

  it("renders fallback cleanly when TimeFlow receives placeholder or null", () => {
    const html = renderToString(<TimeFlow time="--:--:--" />);
    const nullHtml = renderToString(<TimeFlow time={null} fallback="--:--" />);

    expect(html).toContain("--:--:--");
    expect(nullHtml).toContain("--:--");
  });

  it("renders DurationFlow in English and Vietnamese units", () => {
    const enHtml = renderToString(<DurationFlow totalMinutes={263} locale="en" />);
    const viHtml = renderToString(<DurationFlow totalMinutes={45} locale="vi" />);
    const exactHoursHtml = renderToString(<DurationFlow totalMinutes={120} locale="en" />);

    expect(enHtml).toContain("<span>h</span>");
    expect(enHtml).toContain("items-center");
    expect(enHtml).not.toContain("items-baseline");
    expect(enHtml).toContain("<span class=\"sr-only\">4h 23m</span>");
    expect(viHtml).toContain("<span class=\"sr-only\">45p</span>");
    expect(exactHoursHtml).toContain("<span class=\"sr-only\">2h</span>");
    expect(exactHoursHtml).not.toContain("<span>m</span>");
  });

  it("preserves trailing space in DurationFlow prefix via whitespace-pre", () => {
    const html = renderToString(<DurationFlow totalMinutes={2263} locale="en" prefix="in " />);
    expect(html).toContain("<span class=\"sr-only\">in 37h 43m</span>");
    expect(html).toContain("whitespace-pre");
  });
});
