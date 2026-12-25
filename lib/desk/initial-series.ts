import type { DeskSeriesResponse } from "./types";

// A cold Gate response can send the live head before the historical range.
// Warm responses and servers without progressive delivery still return JSON.
export async function readInitialSeries(
  response: Response,
  showHead: (head: DeskSeriesResponse) => void,
): Promise<DeskSeriesResponse> {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.body || !response.headers.get("content-type")?.startsWith("application/x-ndjson")) {
    return response.json();
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let headReceived = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) throw new Error("Incomplete candle stream");
      pending += value;
      let end: number;
      while ((end = pending.indexOf("\n")) >= 0) {
        const line = pending.slice(0, end);
        pending = pending.slice(end + 1);
        const data = JSON.parse(line);
        if (data.error || !data.candle?.data?.length) throw new Error(data.error || "Missing candles");
        if (headReceived) return data;
        headReceived = true;
        showHead(data);
      }
    }
  } finally {
    reader.releaseLock();
  }
}
