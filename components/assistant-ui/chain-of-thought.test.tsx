import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { LoadingRow } from "@/toolkit/forex/common";
import {
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "./reasoning";
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from "./tool-group";

describe("chain-of-thought reasoning & tool-group triggers", () => {
  it("renders unified neutral icon tiles and durations for completed reasoning and tool calls", () => {
    const reasoningHtml = renderToString(
      <I18nProvider locale="en">
        <ReasoningRoot>
          <ReasoningTrigger duration={3.4} />
          <ReasoningContent>
            <ReasoningText>Check structure</ReasoningText>
          </ReasoningContent>
        </ReasoningRoot>
      </I18nProvider>,
    );

    expect(reasoningHtml).toContain("Thought Process");
    expect(reasoningHtml).toContain("data-slot=\"reasoning-trigger-icon\"");
    expect(reasoningHtml).toContain("bg-muted/50");
    expect(reasoningHtml).toContain("3.4s");

    const toolHtml = renderToString(
      <I18nProvider locale="en">
        <ToolGroupRoot variant="ghost">
          <ToolGroupTrigger
            count={3}
            toolNames={["market_analyze", "market_plan", "market_analyze", "account_risk"]}
            durationMs={1240}
          />
          <ToolGroupContent>Tools</ToolGroupContent>
        </ToolGroupRoot>
      </I18nProvider>,
    );

    expect(toolHtml).toContain("3 tool calls");
    expect(toolHtml).toContain("data-slot=\"tool-group-trigger-icon\"");
    expect(toolHtml).toContain("bg-muted/50");
    expect(toolHtml).not.toContain("bg-info/10");
    expect(toolHtml).toContain("market_analyze, market_plan +1");
    expect(toolHtml).toContain("1.2s");
  });

  it("uses one shared ring spinner and primary accent for running states without nested loading cards", () => {
    const reasoningRunning = renderToString(
      <I18nProvider locale="en">
        <ReasoningRoot streaming>
          <ReasoningTrigger active />
          <ReasoningContent>
            <ReasoningText>Thinking</ReasoningText>
          </ReasoningContent>
        </ReasoningRoot>
      </I18nProvider>,
    );

    const toolRunning = renderToString(
      <I18nProvider locale="en">
        <ToolGroupRoot variant="ghost" streaming>
          <ToolGroupTrigger count={1} active toolNames={["market_scan"]} />
          <ToolGroupContent>
            <CollapsibleToolWrapper title="PA & S/R Market Scan" status="running">
              <LoadingRow label="Scanning Price Action & S/R across pairs…" showIndicator={false} />
            </CollapsibleToolWrapper>
          </ToolGroupContent>
        </ToolGroupRoot>
      </I18nProvider>,
    );

    expect(reasoningRunning).toContain('data-variant="ring"');
    expect(reasoningRunning).toContain("text-primary");
    expect(reasoningRunning).not.toContain("dot-matrix");

    expect(toolRunning).toContain('data-variant="ring"');
    expect(toolRunning).not.toContain('data-variant="dither"');
    expect(toolRunning).not.toContain("dot-matrix");
    expect(toolRunning).not.toContain("frosted-card");
    expect(toolRunning).not.toContain("text-info");
    expect(toolRunning).toContain("Scanning Price Action &amp; S/R across pairs…");
    // Only the wrapper header renders the visible spinner when showIndicator is false.
    expect((toolRunning.match(/data-slot="spinner"/g) ?? []).length).toBe(2);
    expect(toolRunning).toContain("group-data-open/trigger:hidden");
  });

  it("shows error and action-needed states with distinct semantic styling", () => {
    const errorHtml = renderToString(
      <I18nProvider locale="vi">
        <ToolGroupRoot variant="ghost">
          <ToolGroupTrigger
            count={2}
            status="incomplete"
            errorCount={1}
          />
          <ToolGroupContent>Tools</ToolGroupContent>
        </ToolGroupRoot>
      </I18nProvider>,
    );

    expect(errorHtml).toContain("2 lượt gọi công cụ");
    expect(errorHtml).toContain("1 lỗi");
    expect(errorHtml).toContain("text-destructive");

    const warnHtml = renderToString(
      <I18nProvider locale="vi">
        <ToolGroupRoot variant="ghost">
          <ToolGroupTrigger count={1} status="requires-action" />
          <ToolGroupContent>Tools</ToolGroupContent>
        </ToolGroupRoot>
      </I18nProvider>,
    );

    expect(warnHtml).toContain("Chờ xác nhận");
    expect(warnHtml).toContain("text-warn");
  });
});
