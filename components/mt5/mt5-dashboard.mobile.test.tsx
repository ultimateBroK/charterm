import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("Mobile Portfolio layout guards", () => {
  it("contains horizontal overflow on Analytics lens Tabs.List", () => {
    const src = readFileSync(join(process.cwd(), "components/mt5/mt5-dashboard.tsx"), "utf8");
    const idx = src.indexOf('aria-label={isVi ? "Góc nhìn phân tích" : "Analytics views"}');
    expect(idx).toBeGreaterThan(-1);
    const snippet = src.slice(idx, idx + 220);
    expect(snippet).toContain("overflow-x-auto");
    expect(snippet).toContain("max-w-full");
  });

  it("overrides Frame.Header 2-col grid with flex-wrap on OverviewPrimaryStage and EquityHeroCard", () => {
    const stageSrc = readFileSync(
      join(process.cwd(), "components/mt5/trading-overview/overview-primary-stage.tsx"),
      "utf8",
    );
    const heroSrc = readFileSync(
      join(process.cwd(), "components/mt5/trading-overview/equity-hero-card.tsx"),
      "utf8",
    );
    expect(stageSrc).toContain(
      'Frame.Header className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"',
    );
    expect(heroSrc).toContain(
      'Frame.Header className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"',
    );
  });

  it("uses crisp bg-primary z-20 width-based indicator on underline tabs so it stays visible inside overflow-x-auto", () => {
    const src = readFileSync(join(process.cwd(), "components/panelui/tabs.tsx"), "utf8");
    const underlineIdx = src.indexOf("underline: {");
    const pillsIdx = src.indexOf("pills: {");
    const block = src.slice(underlineIdx, pillsIdx);
    expect(block).toContain("bg-primary");
    expect(block).toContain("z-20");
    expect(block).toContain("w-(--active-tab-width)");
    expect(block).not.toContain("right-(--active-tab-right)");
    expect(block).toContain("data-active:font-semibold");
  });

  it("uses compact 2x2 mobile grid on AccountPulseBand, single-row week strip on Calendar, and collapsed mobile radar stats", () => {
    const pulseSrc = readFileSync(
      join(process.cwd(), "components/mt5/trading-overview/account-pulse-band.tsx"),
      "utf8",
    );
    const calSrc = readFileSync(
      join(process.cwd(), "components/mt5/trading-calendar-card.tsx"),
      "utf8",
    );
    const radarSrc = readFileSync(
      join(process.cwd(), "components/mt5/trading-radar-cards.tsx"),
      "utf8",
    );
    expect(pulseSrc).toContain('"grid grid-cols-2 lg:grid-cols-4 gap-0"');
    expect(calSrc).toContain("flex overflow-x-auto scrollbar-none gap-1.5 sm:grid sm:grid-cols-5");
    expect(calSrc).toContain("min-h-[46px] sm:min-h-[54px]");
    expect(radarSrc).toContain("window.innerWidth < 768");
  });
});
