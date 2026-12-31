import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("Portfolio initial loading without sample/mock flash", () => {
  const providerSrc = readFileSync(
    join(process.cwd(), "lib/mt5/use-mt5-portfolio-data.tsx"),
    "utf8",
  );
  const pageSrc = readFileSync(
    join(process.cwd(), "components/portfolio/portfolio-quant-page.tsx"),
    "utf8",
  );
  const routeSrc = readFileSync(
    join(process.cwd(), "src/routes/_desk.portfolio.tsx"),
    "utf8",
  );

  it("never initializes or falls back to MOCK_DEMO_* or SAMPLE_BEHAVIORAL_* in PortfolioMt5Provider", () => {
    expect(providerSrc).not.toContain("MOCK_DEMO_ACCOUNT");
    expect(providerSrc).not.toContain("MOCK_DEMO_POSITIONS");
    expect(providerSrc).not.toContain("MOCK_DEMO_HISTORY");
    expect(providerSrc).not.toContain("SAMPLE_BEHAVIORAL_TRADES");
    expect(providerSrc).not.toContain("SAMPLE_BEHAVIORAL_JOURNAL");
    expect(providerSrc).toContain("EMPTY_MT5_ACCOUNT");
  });

  it("hydrates cached Propr/MT5 snapshots synchronously and starts fetches in parallel", () => {
    expect(providerSrc).toContain("client.getQueryData<ProprPortfolioSnapshot>");
    expect(providerSrc).toContain("cachedMt5Snapshot");
    expect(providerSrc).toContain("Promise.all([\n      fetchProprConfig(),\n      refresh(false, true),\n    ])");
    expect(providerSrc).not.toContain("fetchProprConfig().then(");
    expect(providerSrc).toContain("useMt5PreferenceLoaded");
  });

  it("shows a loading skeleton while initial account resolution is pending and prefetches Propr in route loader", () => {
    expect(pageSrc).toContain("PortfolioLoadingSkeleton");
    expect(pageSrc).toContain("shared.initialLoading");
    expect(routeSrc).toContain("readProprAccount(context.queryClient");
  });
});
