import { describe, expect, it } from "bun:test";
import { useCandleStream } from "./use-candle-stream";

describe("useCandleStream hook contract", () => {
  it("exports useCandleStream function", () => {
    expect(typeof useCandleStream).toBe("function");
  });
});
