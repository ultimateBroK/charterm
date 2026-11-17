import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { BREADCRUMB_ELLIPSIS, collapseBreadcrumbItems } from "./collapse";
import { Breadcrumb } from "./index";

describe("collapseBreadcrumbItems", () => {
  it("returns all indices when maxItems is omitted or not exceeded", () => {
    expect(collapseBreadcrumbItems(4)).toEqual([0, 1, 2, 3]);
    expect(collapseBreadcrumbItems(4, { maxItems: 4 })).toEqual([0, 1, 2, 3]);
  });

  it("skips collapsing when only 1 crumb would be hidden", () => {
    expect(collapseBreadcrumbItems(3, { maxItems: 2 })).toEqual([0, 1, 2]);
  });

  it("collapses middle crumbs when 2 or more would be hidden", () => {
    expect(collapseBreadcrumbItems(5, { maxItems: 3 })).toEqual([
      0,
      BREADCRUMB_ELLIPSIS,
      4,
    ]);
    expect(
      collapseBreadcrumbItems(6, {
        maxItems: 4,
        itemsBeforeCollapse: 2,
        itemsAfterCollapse: 2,
      })
    ).toEqual([0, 1, BREADCRUMB_ELLIPSIS, 4, 5]);
  });
});

describe("PanelUI Breadcrumb", () => {
  it("renders accessible landmark, separators, and aria-current page", () => {
    const html = renderToString(
      <Breadcrumb>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="/">Home</Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="/macro">Macro</Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <Breadcrumb.Page>Calendar</Breadcrumb.Page>
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb>
    );

    expect(html).toContain('data-slot="breadcrumb"');
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('data-slot="breadcrumb-list"');
    expect(html).toContain('data-slot="breadcrumb-page"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-slot="breadcrumb-separator"');
    expect(html).toContain('title="Home"');
    expect(html).toContain('title="Calendar"');
  });

  it("supports size='sm', custom separator, and maxItems ellipsis", () => {
    const html = renderToString(
      <Breadcrumb
        size="sm"
        separator="/"
        maxItems={3}
        onEllipsisClick={() => {}}
        ellipsisOpen={false}
        ellipsisLabel="Show hidden"
      >
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="/">Root</Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="/a">A</Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="/a/b">B</Breadcrumb.Link>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <Breadcrumb.Page>Current</Breadcrumb.Page>
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb>
    );

    expect(html).toContain("gap-1 text-xs");
    expect(html).toContain(">/<");
    expect(html).toContain('data-slot="breadcrumb-ellipsis"');
    expect(html).toContain('aria-label="Show hidden"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain(">A</a>");
    expect(html).not.toContain(">B</a>");
    expect(html).toContain(">Root</a>");
    expect(html).toContain(">Current</span>");
  });

  it("supports render prop on Breadcrumb.Link", () => {
    const html = renderToString(
      <Breadcrumb>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link render={<a href="/desk" data-custom="1" />}>
              Desk
            </Breadcrumb.Link>
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb>
    );
    expect(html).toContain('data-custom="1"');
    expect(html).toContain('data-slot="breadcrumb-link"');
    expect(html).toContain('href="/desk"');
  });
});
