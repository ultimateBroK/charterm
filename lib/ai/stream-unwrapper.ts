/**
 * Stream un-wrapper for models (e.g. LM Studio local LLMs) that wrap their entire
 * response inside ```markdown ... ``` code blocks.
 *
 * Intercepts text-delta chunks at the start and end of the stream:
 * - Drops leading ```markdown\n, ```md\n, or ```\n
 * - Drops trailing \n``` or ```
 * - Passes through all regular content with zero latency.
 */
import type { TextStreamPart } from "ai";

export function unwrapMarkdownStream<TOOLS extends Record<string, any>>(): TransformStream<
  TextStreamPart<TOOLS>,
  TextStreamPart<TOOLS>
> {
  let started = false;
  let buffer = "";

  const leadingFenceRegex = /^```(?:markdown|md)?\r?\n/i;

  return new TransformStream({
    transform(chunk, controller) {
      if (chunk.type !== "text-delta") {
        controller.enqueue(chunk);
        return;
      }

      const text = chunk.text;
      if (!text) {
        controller.enqueue(chunk);
        return;
      }

      if (started) {
        controller.enqueue(chunk);
        return;
      }

      buffer += text;

      // If buffer definitely doesn't start with '`', or starts with something else
      if (!buffer.startsWith("`")) {
        started = true;
        controller.enqueue({ ...chunk, text: buffer });
        buffer = "";
        return;
      }

      // If it starts with '`', check if we have completed the fence line (contains newline)
      if (buffer.includes("\n")) {
        started = true;
        const stripped = buffer.replace(leadingFenceRegex, "");
        buffer = "";
        if (stripped.length > 0) {
          controller.enqueue({ ...chunk, text: stripped });
        }
        return;
      }

      // If buffer is long without a newline (e.g. `inline code`), not a fence
      if (buffer.length > 25) {
        started = true;
        controller.enqueue({ ...chunk, text: buffer });
        buffer = "";
        return;
      }

      // Otherwise, wait for next token to resolve leading fence
    },

    flush(controller) {
      if (buffer.length > 0) {
        const stripped = buffer.replace(leadingFenceRegex, "");
        if (stripped.length > 0) {
          controller.enqueue({
            type: "text-delta",
            text: stripped,
          } as TextStreamPart<TOOLS>);
        }
        buffer = "";
      }
    },
  });
}
