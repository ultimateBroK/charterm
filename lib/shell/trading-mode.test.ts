import { describe, expect, it } from "bun:test";
import {
  detectTradingMode,
  normalizeModePathname,
  resolveModeAwareHref,
} from "./trading-mode";

describe("trading-mode helpers", () => {
  it("detects prop, demo, and exness modes from routes and search", () => {
    expect(detectTradingMode("/", "")).toBe("prop");
    expect(detectTradingMode("/demo", "")).toBe("demo");
    expect(detectTradingMode("/exness", "")).toBe("exness");
    expect(detectTradingMode("/portfolio", "?mode=demo")).toBe("demo");
    expect(detectTradingMode("/portfolio", "?mode=exness&tab=shadow")).toBe("exness");
    expect(detectTradingMode("/portfolio", "?tab=shadow")).toBe("prop");
  });

  it("normalizes /demo and /exness to terminal root /", () => {
    expect(normalizeModePathname("/demo")).toBe("/");
    expect(normalizeModePathname("/exness")).toBe("/");
    expect(normalizeModePathname("/macro")).toBe("/macro");
  });

  it("preserves active mode across terminal and portfolio links", () => {
    expect(resolveModeAwareHref("/", "prop")).toBe("/");
    expect(resolveModeAwareHref("/", "demo")).toBe("/demo");
    expect(resolveModeAwareHref("/", "exness")).toBe("/exness");
    expect(resolveModeAwareHref("/portfolio", "exness")).toBe("/portfolio?mode=exness");
    expect(resolveModeAwareHref("/portfolio?tab=shadow", "exness")).toBe("/portfolio?tab=shadow&mode=exness");
    expect(resolveModeAwareHref("/macro", "exness")).toBe("/macro");
  });
});
