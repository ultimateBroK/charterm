import { describe, expect, it } from "bun:test";
import {
  MT5_AUTO_REFRESH_STORAGE_KEY,
  MT5_AUTO_REFRESH_EVENT,
  DEFAULT_AUTO_REFRESH_SEC,
  AUTO_REFRESH_OPTIONS,
} from "./use-mt5-auto-refresh";

describe("use-mt5-auto-refresh constants and storage synchronization", () => {
  it("defines standard auto-refresh options matching Portfolio dropdown", () => {
    expect(AUTO_REFRESH_OPTIONS).toContain(0.5);
    expect(AUTO_REFRESH_OPTIONS).toContain(1);
    expect(AUTO_REFRESH_OPTIONS).toContain(2);
    expect(AUTO_REFRESH_OPTIONS).toContain(3);
    expect(AUTO_REFRESH_OPTIONS).toContain(5);
    expect(AUTO_REFRESH_OPTIONS).toContain(10);
    expect(AUTO_REFRESH_OPTIONS).toContain(0);
  });

  it("uses charterm:mt5-auto-refresh storage key", () => {
    expect(MT5_AUTO_REFRESH_STORAGE_KEY).toBe("charterm:mt5-auto-refresh");
    expect(MT5_AUTO_REFRESH_EVENT).toBe("charterm:mt5-auto-refresh-change");
    expect(DEFAULT_AUTO_REFRESH_SEC).toBe(2);
  });
});
