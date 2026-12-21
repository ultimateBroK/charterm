import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Micro } from "./micro";

describe("PanelUI Micro", () => {
  it("exposes only the selected speed as a tab stop", () => {
    const html = renderToStaticMarkup(
      <Micro size="compact">
        <Micro.Segments value="500" aria-label="Replay speed">
          <Micro.Segment value="1000">1x</Micro.Segment>
          <Micro.Segment value="500">2x</Micro.Segment>
        </Micro.Segments>
      </Micro>,
    );
    expect(html).toContain('data-size="compact"');
    expect(html).toContain('role="radiogroup"');
    expect(html).toMatch(/aria-checked="true" tabindex="0"[^>]*>2x/i);
    expect(html).toMatch(/aria-checked="false" tabindex="-1"[^>]*>1x/i);
  });

  it("keeps 20 risk divisions independent from percentage units", () => {
    const html = renderToStaticMarkup(
      <Micro.Progress value={35} max={100} ticks={20} tone="warning" aria-label="Daily R Runway" />,
    );
    expect(html).toContain('aria-valuenow="35"');
    expect(html.match(/<span /g)).toHaveLength(21);
    expect(html.match(/background:var\(--warning\)/g)).toHaveLength(7);
  });

  it("keeps trailing zeros and signs on account returns", () => {
    expect(renderToStaticMarkup(<Micro.Delta decimals={1} value={2} />)).toContain("+2.0%");
    expect(renderToStaticMarkup(<Micro.Delta decimals={1} value={-1.2} />)).toContain("−1.2%");
  });
});
