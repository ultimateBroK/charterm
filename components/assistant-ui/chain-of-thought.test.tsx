import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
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
  it("renders distinct icon tiles and durations for reasoning and tool calls", () => {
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
    expect(reasoningHtml).toContain("bg-primary/10");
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
    expect(toolHtml).toContain("bg-info/10");
    expect(toolHtml).toContain("market_analyze, market_plan +1");
    expect(toolHtml).toContain("1.2s");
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
