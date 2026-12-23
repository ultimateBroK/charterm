import { afterEach, describe, expect, test } from "bun:test";
import path from "node:path";
import { getActiveBrandId, DEFAULT_BRAND_ID } from "../lib/brand/presets";
import {
  BENCH_TARGET_ROOT,
  buildBenchPlan,
  formatLtoComparison,
  parseCliArgs,
} from "./bench-release-lto.mts";

const BRAND_ENV_KEYS = ["PUBLIC_BRAND_ID", "NEXT_PUBLIC_BRAND_ID", "DEFAULT_BRAND_ID"] as const;
const savedEnv: Record<string, string | undefined> = {};
for (const key of BRAND_ENV_KEYS) {
  savedEnv[key] = process.env[key];
}

afterEach(() => {
  for (const key of BRAND_ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("bench-release-lto", () => {
  test("formatLtoComparison returns exact size and time delta percentages", () => {
    const res = formatLtoComparison(
      {
        buildSeconds: 100,
        binaryBytes: 20_000_000,
        healthzP50Ms: 1.0,
        healthzP99Ms: 2.0,
        smcThroughputPerSec: 1000,
      },
      {
        buildSeconds: 125,
        binaryBytes: 17_000_000,
        healthzP50Ms: 0.8,
        healthzP99Ms: 1.5,
        smcThroughputPerSec: 1200,
      },
    );

    expect(res.buildTimeDeltaPct).toBeCloseTo(25, 6);
    expect(res.binarySizeDeltaPct).toBeCloseTo(-15, 6);
    expect(res.healthzP50DeltaPct).toBeCloseTo(-20, 6);
    expect(res.healthzP99DeltaPct).toBeCloseTo(-25, 6);
    expect(res.smcThroughputDeltaPct).toBeCloseTo(20, 6);
    expect(res.summary).toContain("+25.00%");
    expect(res.summary).toContain("-15.00%");
  });

  test("formatLtoComparison handles zero baseline without NaN or Infinity", () => {
    const res = formatLtoComparison(
      {
        buildSeconds: 0,
        binaryBytes: 0,
        healthzP50Ms: 0,
        healthzP99Ms: 0,
        smcThroughputPerSec: 0,
      },
      {
        buildSeconds: 42,
        binaryBytes: 12_345,
        healthzP50Ms: 0.5,
        healthzP99Ms: 1.0,
        smcThroughputPerSec: 500,
      },
    );

    expect(Number.isFinite(res.buildTimeDeltaPct)).toBe(true);
    expect(Number.isFinite(res.binarySizeDeltaPct)).toBe(true);
    expect(res.buildTimeDeltaPct).toBe(0);
    expect(res.binarySizeDeltaPct).toBe(0);
    expect(res.healthzP50DeltaPct).toBe(0);
    expect(res.healthzP99DeltaPct).toBe(0);
    expect(res.smcThroughputDeltaPct).toBe(0);
    expect(res.summary).not.toContain("NaN");
    expect(res.summary).not.toContain("Infinity");
  });

  test("parseCliArgs and buildBenchPlan isolate target-dirs under /tmp/charterm-lto-bench", () => {
    const opts = parseCliArgs(["--dry-run", "--runs", "3", "--out", "/tmp/lto-out.json"]);
    expect(opts).toEqual({
      dryRun: true,
      runs: 3,
      outPath: "/tmp/lto-out.json",
      help: false,
    });

    const plan = buildBenchPlan(opts);
    expect(plan).toHaveLength(2);
    expect(plan[0]?.lto).toBe("false");
    expect(plan[1]?.lto).toBe("thin");
    for (const step of plan) {
      expect(step.targetDir.startsWith(BENCH_TARGET_ROOT)).toBe(true);
      expect(path.basename(step.targetDir)).toMatch(/^lto-(false|thin)$/);
      expect(step.env.CARGO_PROFILE_RELEASE_LTO).toBe(step.lto);
      expect(step.cargoArgs).toContain("--target-dir");
      expect(step.cargoArgs).toContain(step.targetDir);
    }
    expect(plan[0]?.targetDir).not.toBe(plan[1]?.targetDir);
  });
});

describe("brand env fallback", () => {
  test("getActiveBrandId prefers PUBLIC_BRAND_ID, falls back to NEXT_PUBLIC_BRAND_ID, then DEFAULT_BRAND_ID", () => {
    process.env.PUBLIC_BRAND_ID = "fx-desk";
    process.env.NEXT_PUBLIC_BRAND_ID = "verdant";
    process.env.DEFAULT_BRAND_ID = "gridline";
    expect(getActiveBrandId()).toBe("fx-desk");

    delete process.env.PUBLIC_BRAND_ID;
    expect(getActiveBrandId()).toBe("verdant");

    delete process.env.NEXT_PUBLIC_BRAND_ID;
    expect(getActiveBrandId()).toBe("gridline");

    delete process.env.DEFAULT_BRAND_ID;
    expect(getActiveBrandId()).toBe(DEFAULT_BRAND_ID);
  });
});
