import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  AnimatedHeightSwitch,
  CollapsibleContent,
  ToggleChevron,
  useSlidingDoor,
} from "./collapsible-motion";

describe("collapsible-motion primitives", () => {
  it("omits CollapsibleContent children when closed and renders them when open", () => {
    const closedHtml = renderToString(
      <CollapsibleContent open={false}>
        <span>Hidden body</span>
      </CollapsibleContent>,
    );
    expect(closedHtml).not.toContain("Hidden body");

    const warmClosedHtml = renderToString(
      <CollapsibleContent open={false} keepMountedAfterOpen>
        <span>Warm hidden body</span>
      </CollapsibleContent>,
    );
    expect(warmClosedHtml).not.toContain("Warm hidden body");

    const openHtml = renderToString(
      <CollapsibleContent open={true} keepMountedAfterOpen innerClassName="custom-inner">
        <span>Visible body</span>
      </CollapsibleContent>,
    );
    expect(openHtml).toContain("Visible body");
    expect(openHtml).toContain("custom-inner");
  });

  it("renders AnimatedHeightSwitch with only the active keyed branch on SSR", () => {
    const html = renderToString(
      <AnimatedHeightSwitch switchKey="compact">
        <div>Compact Strip</div>
      </AnimatedHeightSwitch>,
    );
    expect(html).toContain("Compact Strip");
  });

  it("renders ToggleChevron cleanly for open and closed states", () => {
    const closedHtml = renderToString(<ToggleChevron open={false} />);
    const openHtml = renderToString(<ToggleChevron open={true} direction="right" />);
    const upClosedHtml = renderToString(<ToggleChevron open={false} direction="up" />);
    const upOpenHtml = renderToString(<ToggleChevron open={true} direction="up" />);
    expect(closedHtml).toContain("<svg");
    expect(openHtml).toContain("<svg");
    expect(upClosedHtml).toContain("<svg");
    expect(upClosedHtml).not.toContain("rotate-180");
    expect(upOpenHtml).toContain("<svg");
    expect(upOpenHtml).toContain("rotate-180");
  });

  it("initializes useSlidingDoor cleanly for open and closed states", () => {
    function Probe({ open }: { open: boolean }) {
      const door = useSlidingDoor(open);
      return (
        <div
          data-phase={door.phase}
          data-mounted={String(door.isMounted)}
          data-overlay={String(door.isOverlay)}
          data-has-end={String(typeof door.onTransitionEnd === "function")}
        />
      );
    }

    const openHtml = renderToString(<Probe open={true} />);
    expect(openHtml).toContain('data-phase="open"');
    expect(openHtml).toContain('data-mounted="true"');
    expect(openHtml).toContain('data-overlay="false"');
    expect(openHtml).toContain('data-has-end="true"');

    const closedHtml = renderToString(<Probe open={false} />);
    expect(closedHtml).toContain('data-phase="closed"');
    expect(closedHtml).toContain('data-mounted="false"');
    expect(closedHtml).toContain('data-overlay="false"');
    expect(closedHtml).toContain('data-has-end="true"');
  });
});
