import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { NotFoundPage } from "@/components/shell/not-found-page";
import {
  NotFound,
  NotFoundActions,
  NotFoundCode,
  NotFoundDescription,
  NotFoundTitle,
} from "./index";
import { GLYPH_COLUMNS, GLYPH_ROWS, ICONS, digitGlyph } from "./glyphs";

describe("PanelUI NotFound glyphs", () => {
  it("builds solid and outline 15x21 digit glyphs and Scramble icons", () => {
    const solid = digitGlyph("4", "solid");
    const outline = digitGlyph("4", "outline");
    expect(solid).not.toBeNull();
    expect(outline).not.toBeNull();
    expect(solid!.length).toBe(GLYPH_ROWS);
    expect(solid![0]!.length).toBe(GLYPH_COLUMNS);

    const solidCells = solid!.flat().filter(Boolean).length;
    const outlineCells = outline!.flat().filter(Boolean).length;
    expect(outlineCells).toBeGreaterThan(0);
    expect(outlineCells).toBeLessThan(solidCells);
    expect(digitGlyph("?", "solid")).toBeNull();
    expect(ICONS.length).toBe(3);
  });
});

describe("PanelUI NotFound", () => {
  it("renders compound slots, backdrop, canvas, heading, and actions", () => {
    const html = renderToString(
      <NotFound>
        <NotFound.Code code="404" color="warning" />
        <NotFound.Title as="h1">Nothing lives here</NotFound.Title>
        <NotFound.Description>Try another route.</NotFound.Description>
        <NotFound.Actions>
          <a href="/">Home</a>
        </NotFound.Actions>
      </NotFound>,
    );

    expect(html).toContain('data-slot="not-found"');
    expect(html).toContain('data-slot="not-found-backdrop"');
    expect(html).toContain('data-slot="not-found-code"');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Error 404"');
    expect(html).toContain("[--pu-color:var(--warning)]");
    expect(html).toContain("<canvas");
    expect(html).toContain('data-slot="not-found-title"');
    expect(html).toContain("<h1");
    expect(html).toContain('data-slot="not-found-description"');
    expect(html).toContain('data-slot="not-found-actions"');
  });

  it("supports named exports and backdrop={false}", () => {
    const html = renderToString(
      <NotFound backdrop={false}>
        <NotFoundCode code="500" color="destructive" label="Server error" />
        <NotFoundTitle as="h2">Server error</NotFoundTitle>
        <NotFoundDescription>Please retry.</NotFoundDescription>
        <NotFoundActions>
          <button type="button">Retry</button>
        </NotFoundActions>
      </NotFound>,
    );

    expect(html).not.toContain('data-slot="not-found-backdrop"');
    expect(html).toContain('aria-label="Server error"');
    expect(html).toContain("[--pu-color:var(--destructive)]");
    expect(html).toContain("<h2");
  });

  it("renders NotFoundPage with <main> landmark, localized copy, and PanelUI buttons", () => {
    const viHtml = renderToString(<NotFoundPage locale="vi" />);
    expect(viHtml).toContain("<main");
    expect(viHtml).toContain('data-slot="not-found"');
    expect(viHtml).toContain('aria-label="Mã lỗi 404"');
    expect(viHtml).toContain("Không tìm thấy trang này");
    expect(viHtml).toContain('href="/"');
    expect(viHtml).toContain("Về bàn làm việc");
    expect(viHtml).toContain('href="/chat"');
    expect(viHtml).toContain("Mở AI Copilot");

    const enHtml = renderToString(<NotFoundPage locale="en" />);
    expect(enHtml).toContain('aria-label="Error 404"');
    expect(enHtml).toContain("Nothing lives at this address");
    expect(enHtml).toContain("Back to terminal");
    expect(enHtml).toContain("Open AI Copilot");
  });
});
