import { describe, expect, it } from "bun:test";
import { getAuroraTheme } from "./theme";

describe("getAuroraTheme", () => {
  it("returns black background and specified candle colors in dark mode", () => {
    const theme = getAuroraTheme(true);

    expect(theme.isDark).toBe(true);
    expect(theme.background).toBe("#000000");
    expect(theme.scaleBackground).toBe("#000000");
    expect(theme.surface).toBe("#0a0a0c");
    expect(theme.bull).toBe("#32bb84");
    expect(theme.bullWick).toBe("#32bb84");
    expect(theme.bear).toBe("#f5485d");
    expect(theme.bearWick).toBe("#f5485d");
    expect(theme.grid).toBe("rgba(255, 255, 255, 0.05)");
  });

  it("returns light theme defaults in light mode", () => {
    const theme = getAuroraTheme(false);

    expect(theme.isDark).toBe(false);
    expect(theme.background).toBe("#ffffff");
    expect(theme.scaleBackground).toBe("#ffffff");
    expect(theme.bull).toBe("#16a34a");
    expect(theme.bear).toBe("#dc2626");
  });
});
