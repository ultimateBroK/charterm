import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { Badge } from "./badge";

describe("PanelUI Badge", () => {
  it("renders default variant and md size", () => {
    const html = renderToString(<Badge>New</Badge>);
    expect(html).toContain('data-slot="badge"');
    expect(html).toContain('data-variant="default"');
    expect(html).toContain("bg-primary");
    expect(html).toContain("h-6");
    expect(html).toContain("New");
  });

  it("supports sm, md, and lg sizes", () => {
    const smHtml = renderToString(<Badge size="sm">SM</Badge>);
    const lgHtml = renderToString(<Badge size="lg">LG</Badge>);
    expect(smHtml).toContain("h-5");
    expect(smHtml).toContain("text-[0.6875rem]");
    expect(lgHtml).toContain("h-7");
    expect(lgHtml).toContain("text-[0.8125rem]");
  });

  it("renders tinted semantic variants using --badge-color", () => {
    for (const [variant, token] of [
      ["success", "--success"],
      ["info", "--info"],
      ["warning", "--warning"],
      ["destructive", "--destructive"],
    ] as const) {
      const html = renderToString(<Badge variant={variant}>{variant}</Badge>);
      expect(html).toContain(`data-variant="${variant}"`);
      expect(html).toContain(`[--badge-color:var(${token})]`);
    }
  });

  it("renders static dot and pulsing dot with motion-reduce guard", () => {
    const dotHtml = renderToString(
      <Badge variant="success" dot>
        Paid
      </Badge>
    );
    expect(dotHtml).toContain('data-slot="badge-dot"');
    expect(dotHtml).toContain('aria-hidden="true"');
    expect(dotHtml).not.toContain("animate-ping");

    const pulseHtml = renderToString(
      <Badge variant="info" dot="pulse">
        Syncing
      </Badge>
    );
    expect(pulseHtml).toContain('data-slot="badge-dot"');
    expect(pulseHtml).toContain("animate-ping");
    expect(pulseHtml).toContain("motion-reduce:hidden");
  });

  it("supports polymorphic render prop", () => {
    const html = renderToString(
      <Badge variant="outline" render={<a href="/status" />}>
        Link Badge
      </Badge>
    );
    expect(html).toContain("<a ");
    expect(html).toContain('href="/status"');
    expect(html).toContain('data-slot="badge"');
    expect(html).toContain("Link Badge");
  });
});
