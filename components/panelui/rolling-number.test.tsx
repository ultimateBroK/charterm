import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { DurationFlow, NumberFlow, RollingNumber, TimeFlow } from "./rolling-number";

describe("RollingNumber / NumberFlow", () => {
  it("renders accessible sr-only label and rolling digit columns", () => {
    const html = renderToString(
      <NumberFlow value={1250.75} format={{ style: "currency", currency: "USD" }} />,
    );

    expect(html).toContain("$1,250.75");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("number-flow-mask");
    expect(html).toContain("number-flow-column");
    expect(html).toContain("translateY(-50%)");
  });

  it("supports prefix and suffix and includes them in sr-only label", () => {
    const html = renderToString(
      <RollingNumber
        value={68.5}
        format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
        prefix="~"
        suffix="%"
        tight
      />,
    );

    expect(html).toContain("~68.5%");
    expect(html).toContain("leading-[1.3]");
    expect(html).toContain("leading-[1.1]");
  });

  it("renders fallback cleanly when value is non-finite", () => {
    const nanHtml = renderToString(<NumberFlow value={Number.NaN} fallback="N/A" />);
    const infHtml = renderToString(<NumberFlow value={Number.POSITIVE_INFINITY} />);

    expect(nanHtml).toContain("N/A");
    expect(infHtml).toContain("—");
  });

  it("normalizes -0 to 0 without minus flicker", () => {
    const html = renderToString(
      <NumberFlow value={-0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />,
    );

    expect(html).toContain("0.00");
    expect(html).not.toContain("-0.00");
  });
});

describe("TimeFlow & DurationFlow", () => {
  it("renders HH:MM:SS with rolling digit columns and accessible text", () => {
    const html = renderToString(<TimeFlow time="09:05:42" />);

    expect(html).toContain("09:05:42");
    expect(html).toContain("number-flow-column");
    expect(html).toContain("translateY(-90%)");
    expect(html).toContain("translateY(-40%)");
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
    expect(enHtml).toContain("<span class=\"sr-only\">4h 23m</span>");
    expect(enHtml).toContain("number-flow-column");
    expect(viHtml).toContain("<span class=\"sr-only\">45p</span>");
    expect(exactHoursHtml).toContain("<span class=\"sr-only\">2h</span>");
    expect(exactHoursHtml).not.toContain("<span>m</span>");
  });
});
