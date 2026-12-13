import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ConfigCard, ConfigStatusBanner } from "@/components/ui/config-card";

describe("Core adapters built on PanelUI", () => {
  it("renders ConfigCard and ConfigStatusBanner using PanelUI Frame, Switch, and Alert", () => {
    const html = renderToString(
      <ConfigCard
        title="MT5 MCP"
        enabled={true}
        onEnabledChange={() => {}}
        status={{ type: "success", message: "Connected", details: "2ms" }}
      >
        <div>Fields</div>
      </ConfigCard>,
    );
    expect(html).toContain('data-config-card=""');
    expect(html).toContain('data-slot="alert"');
    expect(html).toContain('role="switch"');
    expect(html).toContain("Connected");
    expect(html).not.toContain("glass-surface");
    expect(html).not.toContain("glass-chip");
    expect(html).not.toContain("glass-hairline");

    const bannerHtml = renderToString(
      <ConfigStatusBanner status={{ type: "error", message: "Auth failed" }} />,
    );
    expect(bannerHtml).toContain("Auth failed");
    expect(bannerHtml).not.toContain("glass-surface");
  });
});
