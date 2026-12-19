import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { UIMessage } from "ai";
import { sanitizeMessagesForTextProviders } from "./message-sanitizer";

describe("sanitizeMessagesForTextProviders", () => {
  it("preserves tool calls and tool results for deepseek provider in multi-turn conversations", async () => {
    const multiTurnMessages = [
      {
        id: "msg-1",
        role: "user",
        parts: [{ type: "text", text: "/plan XAUUSD" }],
      },
      {
        id: "msg-2",
        role: "assistant",
        parts: [
          { type: "text", text: "Tôi đang phân tích XAUUSD..." },
          {
            type: "tool-call",
            toolCallId: "call-123",
            toolName: "market_smc",
            args: { symbol: "XAUUSD" },
          },
        ],
      },
      {
        id: "msg-3",
        role: "tool",
        parts: [
          {
            type: "tool-result",
            toolCallId: "call-123",
            toolName: "market_smc",
            result: { modelBrief: "H4 Bullish BOS, M15 FVG tại 2650" },
          },
        ],
      },
      {
        id: "msg-4",
        role: "assistant",
        parts: [{ type: "text", text: "Kế hoạch: Chờ hồi về FVG 2650 mua lên." }],
      },
      {
        id: "msg-5",
        role: "user",
        parts: [{ type: "text", text: "Nếu thủng 2640 thì sao?" }],
      },
    ] as unknown as UIMessage[];

    const result = await sanitizeMessagesForTextProviders(
      multiTurnMessages,
      "deepseek",
      "deepseek-chat",
    );

    // DeepSeek MUST retain all 5 messages including tool-call and tool-result
    assert.equal(result.length, 5);
    assert.equal(result[1]?.role, "assistant");
    const assistant = result[1] as unknown as { parts: Array<{ type: string }> };
    assert.equal(assistant.parts.length, 2);
    assert.equal(assistant.parts[1]?.type, "tool-call");

    assert.equal(result[2]?.role, "tool");
    const toolMsg = result[2] as unknown as { parts: Array<{ type: string }> };
    assert.equal(toolMsg.parts[0]?.type, "tool-result");
  });

  it("strips image parts for non-vision deepseek models while retaining text", async () => {
    const messagesWithImage = [
      {
        id: "msg-1",
        role: "user",
        parts: [
          { type: "text", text: "Xem hình này giúp tôi" },
          { type: "image", image: "https://example.com/chart.png" },
        ],
      },
    ] as unknown as UIMessage[];

    const result = await sanitizeMessagesForTextProviders(
      messagesWithImage,
      "deepseek",
      "deepseek-chat",
    );

    assert.equal(result.length, 1);
    const userMsg = result[0] as unknown as { parts: Array<{ type: string; text?: string }> };
    assert.equal(userMsg.parts.length, 1);
    assert.equal(userMsg.parts[0]?.type, "text");
    assert.equal(userMsg.parts[0]?.text, "Xem hình này giúp tôi");
  });

  it("preserves supported image file parts (PNG/JPEG/WebP/GIF) for deepseek-flash while stripping unsupported PDF files", async () => {
    const messagesWithImagesAndPdf = [
      {
        id: "msg-1",
        role: "user",
        parts: [
          { type: "text", text: "Phân tích chart XAUUSD này" },
          { type: "image", image: "data:image/png;base64,abc" },
          {
            type: "file",
            mediaType: "image/webp",
            filename: "chart.webp",
            url: "data:image/webp;base64,xyz",
          },
          {
            type: "file",
            mediaType: "application/pdf",
            filename: "report.pdf",
            url: "data:application/pdf;base64,pdf",
          },
        ],
      },
    ] as unknown as UIMessage[];

    const result = await sanitizeMessagesForTextProviders(
      messagesWithImagesAndPdf,
      "deepseek",
      "deepseek-flash",
    );

    assert.equal(result.length, 1);
    const userMsg = result[0] as unknown as {
      parts: Array<{ type: string; text?: string; mediaType?: string }>;
    };
    assert.equal(userMsg.parts.length, 3);
    assert.equal(userMsg.parts[0]?.type, "text");
    assert.equal(userMsg.parts[1]?.type, "image");
    assert.equal(userMsg.parts[2]?.type, "file");
    assert.equal(userMsg.parts[2]?.mediaType, "image/webp");
  });

  it("preserves tool calls and supported images for google provider while stripping PDFs", async () => {
    const messages = [
      {
        id: "msg-1",
        role: "user",
        parts: [
          { type: "text", text: "Phân tích EURUSD" },
          { type: "file", mediaType: "image/png", filename: "chart.png", url: "data:image/png;base64,abc" },
          { type: "file", mediaType: "application/pdf", filename: "doc.pdf", url: "data:application/pdf;base64,def" },
        ],
      },
      {
        id: "msg-2",
        role: "assistant",
        parts: [
          { type: "text", text: "Đang gọi tool..." },
          {
            type: "tool-call",
            toolCallId: "call-999",
            toolName: "market_smc",
            args: {},
          },
        ],
      },
      {
        id: "msg-3",
        role: "tool",
        parts: [{ type: "tool-result", toolCallId: "call-999", result: {} }],
      },
    ] as unknown as UIMessage[];

    const result = await sanitizeMessagesForTextProviders(
      messages,
      "google",
      "gemini-4-hydrogen",
    );

    assert.equal(result.length, 3);
    assert.equal(result[0]?.role, "user");
    const userMsg = result[0] as unknown as { parts: Array<{ type: string; mediaType?: string }> };
    assert.equal(userMsg.parts.length, 2);
    assert.equal(userMsg.parts[1]?.mediaType, "image/png");
    assert.equal(result[1]?.role, "assistant");
    const assistant = result[1] as unknown as { parts: Array<{ type: string }> };
    assert.equal(assistant.parts.length, 2);
    assert.equal(assistant.parts[1]?.type, "tool-call");
    assert.equal(result[2]?.role, "tool");
  });
});
