import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const terminalCanvasSrc = readFileSync(
  resolve(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"),
  "utf8",
);
const splitHeaderSrc = readFileSync(
  resolve(process.cwd(), "components/panels/terminal-canvas/split-chart-header-islands.tsx"),
  "utf8",
);
const statusBadgeSrc = readFileSync(
  resolve(process.cwd(), "components/charts/chart-market-status-badge.tsx"),
  "utf8",
);

describe("terminal market status deduplication & mobile timeframe strip", () => {
  it("keeps ChartMarketStatusBadge as the single Closed status control (no duplicate Closed badges)", () => {
    expect(terminalCanvasSrc).toContain("<ChartMarketStatusBadge");
    expect(terminalCanvasSrc).not.toContain('<span>{isVi ? "Đóng cửa" : "Closed"}</span>');
    expect(terminalCanvasSrc).not.toContain('<span>{isVi ? "Đóng" : "Closed"}</span>');
  });

  it("shows concise CLOSED/ĐÓNG label on ChartMarketStatusBadge starting at 380px phones", () => {
    expect(statusBadgeSrc).toContain("min-[380px]:inline");
    expect(statusBadgeSrc).not.toContain('hidden min-[440px]:inline">{isVi ? "ĐÓNG" : "CLOSED"}');
  });

  it("keeps the mobile timeframe bar wrapper free of border-dissolving mask styles and uses frosted glass", () => {
    expect(terminalCanvasSrc).toContain("pr-1");
    expect(terminalCanvasSrc).not.toContain("[mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)]");
    const timeframeSrc = readFileSync(
      resolve(process.cwd(), "components/desk/timeframe-bar.tsx"),
      "utf8",
    );
    expect(timeframeSrc).toContain("FROSTED_COCKPIT_ISLAND");
  });

  it("binds the market breaks toggle to chartAppearance.showMarketBreaks instead of legacy indicators.breaks", () => {
    expect(statusBadgeSrc).toContain("showMarketBreaks !== false");
    expect(statusBadgeSrc).toContain("onShowMarketBreaksChange");
    expect(statusBadgeSrc).not.toContain("indicators?.breaks");
    expect(terminalCanvasSrc).toContain("showMarketBreaks={chartAppearance.showMarketBreaks !== false}");
    expect(terminalCanvasSrc).toContain("onShowMarketBreaksChange={onShowMarketBreaksChange}");
    expect(splitHeaderSrc).toContain("showMarketBreaks={showMarketBreaks}");
    expect(splitHeaderSrc).toContain("onShowMarketBreaksChange={onShowMarketBreaksChange}");
  });
});
