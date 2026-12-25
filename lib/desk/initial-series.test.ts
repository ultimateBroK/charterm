import { expect, test } from "bun:test";
import { readInitialSeries } from "./initial-series";

const frame = (count: number) => ({ label: "Nến", candle: { data: Array.from({ length: count }, (_, n) => n) } });
const headers = { "content-type": "application/x-ndjson" };

test("cold series publishes the head first even across split UTF-8 and line boundaries", async () => {
  const bytes = new TextEncoder().encode([frame(1), frame(3)].map((f) => JSON.stringify(f) + "\n").join(""));
  const stream = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  const heads: unknown[] = [];
  const result = await readInitialSeries(new Response(stream, { headers }), (head) => heads.push(head));
  expect(heads).toEqual([frame(1)]);
  expect(result).toEqual(frame(3));
});

test("warm JSON does not show a preview and a truncated stream never resolves as full history", async () => {
  const heads: unknown[] = [];
  const show = (head: unknown) => heads.push(head);
  expect(await readInitialSeries(Response.json(frame(3)), show)).toEqual(frame(3));
  expect(heads).toHaveLength(0);
  const incomplete = new Response(JSON.stringify(frame(1)) + "\n", { headers });
  await expect(readInitialSeries(incomplete, show)).rejects.toThrow("Incomplete candle stream");
  expect(heads).toEqual([frame(1)]);
});
