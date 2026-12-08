import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { Button, buttonVariants } from "./button";

describe("PanelUI Button", () => {
  it("renders default variant and md size", () => {
    const html = renderToString(<Button>Save</Button>);
    expect(html).toContain('data-slot="button"');
    expect(html).toContain('data-variant="default"');
    expect(html).toContain("backdrop-blur-md");
    expect(html).toContain("shadow-[var(--btn-frosted-shadow)]");
    expect(html).toContain("h-9");
    expect(html).toContain("rounded-lg");
    expect(html).toContain("Save");
  });

  it("supports xs and icon-xs sizes, pill shape, and fullWidth", () => {
    const xsHtml = renderToString(
      <Button variant="outline" size="xs" shape="pill" fullWidth>
        Compact
      </Button>
    );
    expect(xsHtml).toContain("h-7");
    expect(xsHtml).toContain("rounded-full");
    expect(xsHtml).toContain("w-full");

    const iconXsHtml = renderToString(
      <Button variant="ghost" size="icon-xs" aria-label="Close">
        <span>x</span>
      </Button>
    );
    expect(iconXsHtml).toContain("size-7");
    expect(iconXsHtml).toContain("rounded-md");
  });

  it("renders inline icon children and loading spinner state", () => {
    const slotHtml = renderToString(
      <Button>
        <span>S</span>
        Label
        <span>E</span>
      </Button>
    );
    expect(slotHtml).toContain("S");
    expect(slotHtml).toContain("Label");
    expect(slotHtml).toContain("E");

    const loadingHtml = renderToString(<Button loading>Saving</Button>);
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain('data-slot="button-spinner"');
    expect(loadingHtml).toContain("invisible contents");
  });

  it("renders as link when render prop is an anchor element", () => {
    const html = renderToString(
      <Button render={<a href="/desk" />}>Go</Button>
    );
    expect(html).toContain("<a ");
    expect(html).toContain('href="/desk"');
    expect(html).not.toContain('type="button"');
  });

  it("exposes buttonVariants helper with all variants", () => {
    expect(buttonVariants({ variant: "destructive", size: "lg" })).toContain(
      "bg-destructive"
    );
    expect(buttonVariants({ variant: "secondary", size: "sm" })).toContain(
      "bg-secondary"
    );
    expect(buttonVariants()).not.toMatch(/active:(?:not-disabled:)?scale/);
  });
});
