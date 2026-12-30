import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { SlidersHorizontalIcon, ShieldCheckIcon, ScissorsIcon, CircleXIcon } from "lucide-react";
import { ActionIcon } from "./action-icon";
import { renderPresetIcon } from "@/components/desk/preset-icon";
import { Pagination } from "@/components/panelui/pagination";

describe("Monochrome Lucide icon primitives", () => {
  it("renders ActionIcon tones without resting rainbow text colors", () => {
    const html = renderToString(
      <>
        <ActionIcon label="Targets" tone="info"><SlidersHorizontalIcon /></ActionIcon>
        <ActionIcon label="Break-even" tone="protect"><ShieldCheckIcon /></ActionIcon>
        <ActionIcon label="Partial" tone="reduce"><ScissorsIcon /></ActionIcon>
        <ActionIcon label="Close" tone="close"><CircleXIcon /></ActionIcon>
      </>,
    );
    expect(html).not.toContain("text-info");
    expect(html).not.toContain("text-primary");
    expect(html).not.toContain("text-warn");
    expect(html).not.toMatch(/(?<!hover:)text-destructive/);
    expect(html).toContain("text-muted-foreground");
  });

  it("renders preset icons without colorful resting classes", () => {
    const html = renderToString(
      <>
        {renderPresetIcon("pa_sr")}
        {renderPresetIcon("pivot_range")}
        {renderPresetIcon("smc_core")}
        {renderPresetIcon("orb_fvg")}
      </>,
    );
    expect(html).not.toContain("text-bull");
    expect(html).not.toContain("text-info");
    expect(html).not.toContain("text-primary");
    expect(html).not.toContain("text-warn");
  });

  it("renders Pagination arrows and ellipsis via lucide-react", () => {
    const html = renderToString(<Pagination count={12} page={6} />);
    expect(html).toContain("lucide-chevron-left");
    expect(html).toContain("lucide-chevron-right");
    expect(html).toContain("lucide-ellipsis");
  });
});
