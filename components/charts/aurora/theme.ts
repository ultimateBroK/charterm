import type { AuroraTheme } from "./types";

export function getAuroraTheme(isDark: boolean | "dark" | "light"): AuroraTheme {
  const dark = isDark === true || isDark === "dark";
  if (dark) {
    return {
      isDark: true,
      background: "#000000",
      surface: "#0a0a0c",
      grid: "rgba(255, 255, 255, 0.035)",
      border: "rgba(255, 255, 255, 0.08)",
      text: "#f8fafc",
      textMuted: "#94a3b8",
      bull: "#00d67d",
      bear: "#ff4660",
      bullWick: "#00d67d",
      bearWick: "#ff4660",
      crosshair: "rgba(148, 163, 184, 0.38)",
      scaleBackground: "#000000",
      scaleText: "#94a3b8",
      badgeBg: "#0f172a",
      badgeText: "#f8fafc",
      gridCross: "rgba(255, 255, 255, 0.085)",
      spotlight: "rgba(255, 255, 255, 0.032)",
      hudSurface: "rgba(8, 10, 14, 0.82)",
      hudBorder: "rgba(255, 255, 255, 0.09)",
      wickAlpha: 0.78,
    };
  }

  return {
    isDark: false,
    background: "#ffffff",
    surface: "#f8fafc",
    grid: "rgba(148, 163, 184, 0.18)",
    border: "rgba(203, 213, 225, 0.8)",
    text: "#0f172a",
    textMuted: "#64748b",
    bull: "#16a34a",
    bear: "#dc2626",
    bullWick: "#16a34a",
    bearWick: "#dc2626",
    crosshair: "rgba(100, 116, 139, 0.45)",
    scaleBackground: "#ffffff",
    scaleText: "#64748b",
    badgeBg: "#e2e8f0",
    badgeText: "#0f172a",
    gridCross: "rgba(100, 116, 139, 0.22)",
    spotlight: "rgba(15, 23, 42, 0.03)",
    hudSurface: "rgba(255, 255, 255, 0.90)",
    hudBorder: "rgba(15, 23, 42, 0.12)",
    wickAlpha: 0.85,
  };
}
