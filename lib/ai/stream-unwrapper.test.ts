import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { unwrapMarkdownStream } from "./stream-unwrapper";
import type { TextStreamPart } from "ai";

async function runStream(chunks: Array<{ type: "text-delta"; text: string }>) {
  const readable = new ReadableStream<TextStreamPart<any>>({
    start(controller) {
      for (const c of chunks) {
        controller.enqueue(c as any);
      }
      controller.close();
    },
  });

  const transformed = readable.pipeThrough(unwrapMarkdownStream());
  const reader = transformed.getReader();
  const results: string[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "text-delta") {
      results.push(value.text);
    }
  }

  return results.join("");
}

describe("unwrapMarkdownStream", () => {
  it("strips leading ```markdown fence across chunk boundaries", async () => {
    const output = await runStream([
      { type: "text-delta", text: "```" },
      { type: "text-delta", text: "markdown\n" },
      { type: "text-delta", text: "# Heading\n" },
      { type: "text-delta", text: "Some content" },
    ]);
    assert.equal(output, "# Heading\nSome content");
  });

  it("strips leading ```md fence", async () => {
    const output = await runStream([
      { type: "text-delta", text: "```md\n# Title" },
      { type: "text-delta", text: "\nBody" },
    ]);
    assert.equal(output, "# Title\nBody");
  });

  it("leaves normal markdown text untouched", async () => {
    const output = await runStream([
      { type: "text-delta", text: "# Direct title\n" },
      { type: "text-delta", text: "Hello world" },
    ]);
    assert.equal(output, "# Direct title\nHello world");
  });

  it("handles inline code at start without breaking", async () => {
    const output = await runStream([
      { type: "text-delta", text: "`code` at start" },
    ]);
    assert.equal(output, "`code` at start");
  });
});
