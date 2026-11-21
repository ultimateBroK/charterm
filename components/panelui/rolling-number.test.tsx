import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { RollingNumber } from "./rolling-number";

describe("RollingNumber", () => {
  it("renders accessible sr-only label and rolling digit columns", () => {
    const html = renderToString(
      <RollingNumber value={1250.75} format={{ style: "currency", currency: "USD" }} />,
    );

    expect(html).toContain("$1,250.75");
    expect(html).not.toContain("font-mono");
    expect(html).toContain("items-center");
    expect(html).not.toContain("items-baseline");
    expect(html).toContain("leading-none");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("lining-nums");
    expect(html).toContain("overflow-clip");
    expect(html).toContain("h-[1lh]");
    expect(html).not.toContain("py-px");
    expect(html).toContain("invisible col-start-1 row-start-1 block leading-none");
    expect(html).not.toContain("will-change-transform");
    expect(html).toContain("transition-transform");
    expect(html).toContain("motion-reduce:transition-none");
    expect(html).toContain('data-digit="5"');
    expect(html).toContain("transform:translateY(0%)");
    expect(html).toContain("transform:translateY(-500%)");
    expect(html).not.toContain("translateY(calc(");
    expect(html).toContain("transition-duration:600ms");
  });

  it("supports percent, compact notation, locales, duration, and custom render element", () => {
    const html = renderToString(
      <RollingNumber
        value={0.685}
        format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
        duration={900}
        className="font-mono"
        render={<div />}
      />,
    );

    expect(html).toContain("<div");
    expect(html).toContain("68.5%");
    expect(html).toContain("font-mono");
    expect(html).toContain("transition-duration:900ms");

    const compactHtml = renderToString(
      <RollingNumber
        value={46200}
        format={{ style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }}
      />,
    );
    expect(compactHtml).toContain("$46.2K");
  });

  it("renders fallback cleanly when value is non-finite", () => {
    const nanHtml = renderToString(<RollingNumber value={Number.NaN} />);
    const infHtml = renderToString(<RollingNumber value={Number.POSITIVE_INFINITY} />);

    expect(nanHtml).toContain("—");
    expect(infHtml).toContain("—");
  });

  it("normalizes -0 to 0 without minus flicker", () => {
    const html = renderToString(
      <RollingNumber value={-0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />,
    );

    expect(html).toContain("0.00");
    expect(html).not.toContain("-0.00");
  });
});
