import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { Button } from "./button";
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
  buttonGroupVariants,
} from "./button-group";

describe("PanelUI ButtonGroup", () => {
  it("renders horizontal group track with role=group and data-slot", () => {
    const html = renderToString(
      <ButtonGroup aria-label="Actions">
        <Button variant="outline">Archive</Button>
        <Button variant="outline" aria-pressed>
          Snooze
        </Button>
      </ButtonGroup>
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Actions"');
    expect(html).toContain('data-slot="button-group"');
    expect(html).toContain('data-orientation="horizontal"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("bg-muted");
    expect(html).toContain("rounded-xl");
  });

  it("supports vertical orientation", () => {
    const html = renderToString(
      <ButtonGroup orientation="vertical" aria-label="Zoom">
        <Button variant="ghost" size="icon-sm" aria-label="Zoom in">
          +
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Zoom out">
          -
        </Button>
      </ButtonGroup>
    );
    expect(html).toContain('data-orientation="vertical"');
    expect(html).toContain("flex-col");
  });

  it("renders ButtonGroup.Separator for split buttons", () => {
    const html = renderToString(
      <ButtonGroup aria-label="Publish">
        <Button>Publish</Button>
        <ButtonGroupSeparator />
        <Button size="icon" aria-label="More options">
          v
        </Button>
      </ButtonGroup>
    );
    expect(html).toContain('data-slot="button-group-separator"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('data-orientation="vertical"');
  });

  it("renders ButtonGroup.Text across xs, sm, md, lg sizes", () => {
    const xsHtml = renderToString(<ButtonGroupText size="xs">Symbol</ButtonGroupText>);
    const smHtml = renderToString(<ButtonGroupText size="sm">https://</ButtonGroupText>);
    const lgHtml = renderToString(<ButtonGroupText size="lg">USD</ButtonGroupText>);

    expect(xsHtml).toContain('data-slot="button-group-text"');
    expect(xsHtml).toContain("h-7");
    expect(smHtml).toContain("h-8");
    expect(lgHtml).toContain("h-11");
  });

  it("supports nested ButtonGroup toolbars via variants", () => {
    const rootClasses = buttonGroupVariants({ orientation: "horizontal" }).root();
    expect(rootClasses).toContain("has-[>[data-slot=button-group]]:gap-2");
    expect(rootClasses).toContain("[aria-pressed=true]");
  });
});
