import { describe, expect, it } from "bun:test";
import { getAuroraTheme } from "../src/theme";

describe("getAuroraTheme", () => {
  it("returns black background and specified candle colors in dark mode", () => {
    const theme = getAuroraTheme(true);

    expect(theme.isDark).toBe(true);
    expect(theme.background).toBe("#000000");
    expect(theme.scaleBackground).toBe("#000000");
    expect(theme.surface).toBe("#0a0a0c");
    expect(theme.bull).toBe("#00d67d");
    expect(theme.bullWick).toBe("#00d67d");
    expect(theme.bear).toBe("#ff4660");
    expect(theme.bearWick).toBe("#ff4660");
    expect(theme.grid).toBe("rgba(255, 255, 255, 0.035)");
  });

  it("returns light theme defaults in light mode", () => {
    const theme = getAuroraTheme(false);

    expect(theme.isDark).toBe(false);
    expect(theme.background).toBe("#ffffff");
    expect(theme.scaleBackground).toBe("#ffffff");
    expect(theme.bull).toBe("#16a34a");
    expect(theme.bear).toBe("#dc2626");
  });

  it("supports string parameters 'dark' and 'light'", () => {
    const darkTheme = getAuroraTheme("dark");
    expect(darkTheme.isDark).toBe(true);
    expect(darkTheme.background).toBe("#000000");

    const lightTheme = getAuroraTheme("light");
    expect(lightTheme.isDark).toBe(false);
    expect(lightTheme.background).toBe("#ffffff");
  });
});
