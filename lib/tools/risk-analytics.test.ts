import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { clearProprCredentialsCache } from "@/lib/propr/runtime-config";
import { accountJournalTool } from "./account-journal";
import { accountRiskTool } from "./account-risk";
import { accountSizeTool, calculateLossPerLot } from "./account-size";
import { proprAccountTool } from "./propr-account";

const EXEC_OPTS = { toolCallId: "test-id", messages: [] } as never;

describe("Risk, Journal & Propr Tools", () => {
  describe("calculateLossPerLot", () => {
    it("calculates Gold (XAUUSD) loss per lot correctly", () => {
      const res = calculateLossPerLot("XAUUSD", 2350, 2340);
      assert.equal(res.lossPerLot, 1000);
      assert.equal(res.distancePips, 100);
    });

    it("calculates Forex (EURUSD) loss per lot correctly", () => {
      const res = calculateLossPerLot("EURUSD", 1.085, 1.082);
      assert.equal(res.lossPerLot, 300);
      assert.equal(res.distancePips, 30);
    });

    it("calculates BTCUSD loss per lot correctly", () => {
      const res = calculateLossPerLot("BTCUSD", 60000, 59000);
      assert.equal(res.lossPerLot, 1000);
      assert.equal(res.distancePips, 1000);
    });
  });

  describe("accountSizeTool", () => {
    it("has valid schema and handles custom balance calculation", async () => {
      const res = (await accountSizeTool.execute!(
        {
          symbol: "XAUUSD",
          entryPrice: 2350,
          slPrice: 2340,
          riskPercent: 1.0,
          accountBalance: 10000,
          source: "auto",
        },
        EXEC_OPTS,
      )) as any;

      assert.equal(res.symbol, "XAUUSD");
      assert.equal(res.targetRiskDollars, 100);
      assert.equal(res.recommendedLot, 0.1);
      assert.equal(res.actualRiskUsd, 100);
      assert.ok(res.summaryVi.includes("0.10 Lot"));
    });

    it("computes multiple scenarios (SELL + BUY) in a single call", async () => {
      const res = (await accountSizeTool.execute!(
        {
          symbol: "XAUUSD",
          riskPercent: 1.0,
          accountBalance: 5000,
          source: "auto",
          scenarios: [
            { label: "SELL", entryPrice: 3745, slPrice: 3759 },
            { label: "BUY", entryPrice: 3720, slPrice: 3708 },
          ],
        },
        EXEC_OPTS,
      )) as any;

      assert.equal(res.symbol, "XAUUSD");
      assert.equal(res.scenarios?.length, 2);
      assert.equal(res.scenarios[0].direction, "SELL");
      assert.equal(res.scenarios[0].recommendedLot, 0.03);
      assert.equal(res.scenarios[1].direction, "BUY");
      assert.equal(res.scenarios[1].recommendedLot, 0.04);
      assert.ok(res.summaryVi.includes("SELL"));
      assert.ok(res.summaryVi.includes("BUY"));
    });

    it("returns error if Entry and SL are equal", async () => {
      const res = (await accountSizeTool.execute!(
        {
          symbol: "EURUSD",
          entryPrice: 1.085,
          slPrice: 1.085,
          riskPercent: 1.0,
          source: "auto",
        },
        EXEC_OPTS,
      )) as any;

      assert.ok(res.error?.includes("bằng nhau"));
    });
  });

  describe("accountRiskTool", () => {
    it("has valid schema", () => {
      assert.ok(accountRiskTool.inputSchema);
    });
  });

  describe("accountJournalTool", () => {
    it("has valid schema", () => {
      assert.ok(accountJournalTool.inputSchema);
    });
  });

  describe("proprAccountTool", () => {
    const realFetch = globalThis.fetch;
    const origEnv = { ...process.env };
    let tmpDir = "";

    beforeEach(() => {
      tmpDir = mkdtempSync(path.join(os.tmpdir(), "charterm-propr-tool-"));
      process.env.PROPR_CONFIG_PATH = path.join(tmpDir, "propr.json");
      delete process.env.PROPR_API_KEY;
      clearProprCredentialsCache();
      clearProprSnapshotCache();
    });

    afterEach(() => {
      globalThis.fetch = realFetch;
      clearProprCredentialsCache();
      clearProprSnapshotCache();
      for (const k of ["PROPR_CONFIG_PATH", "PROPR_API_KEY"]) {
        if (origEnv[k] === undefined) delete process.env[k];
        else process.env[k] = origEnv[k];
      }
      if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
    });

    it("gracefully reports unconfigured Propr credentials", async () => {
      assert.ok(proprAccountTool.inputSchema);
      const res = (await proprAccountTool.execute!(
        { action: "overview", forceRefresh: false },
        EXEC_OPTS,
      )) as { kind?: string; configured?: boolean; error?: string };
      assert.equal(res.kind, "propr_account");
      assert.equal(res.configured, false);
      assert.ok(res.error?.includes("Propr"));
    });

    it("inspects live Propr challenge account, risk buffers, and position breach prices", async () => {
      process.env.PROPR_API_KEY = "test-propr-key";
      clearProprCredentialsCache();

      globalThis.fetch = (async (input: unknown) => {
        const url = String(input);
        const okJson = (data: unknown) =>
          new Response(JSON.stringify(data), {
            status: 200,
            headers: { "content-type": "application/json" },
          });

        if (url.includes("/health/services")) return okJson({ gateway: "ok" });
        if (url.includes("/users/me")) return okJson({ userId: "u1" });
        if (url.includes("leverage")) {
          return okJson({ defaults: { crypto: 2, fx: 25 }, overrides: { BTC: 10 } });
        }
        if (url.includes("issuances")) return okJson({ data: [] });
        if (url.includes("challenge-attempts")) {
          return okJson({
            data: [
              {
                accountId: "acc-1",
                status: "active",
                currentPhaseId: "ph-1",
                phases: [{ attemptPhaseId: "ph-1", phaseId: "cfg-1", order: 1, startingBalance: "10000" }],
                challenge: {
                  name: "Propr 10K",
                  initialBalance: "10000",
                  phases: [
                    {
                      phaseId: "cfg-1",
                      name: "Phase 1",
                      drawdownType: "static",
                      maxDrawdownPercent: "6",
                      maxDailyLossPercent: "3",
                      profitTargetPercent: "10",
                    },
                  ],
                },
                account: {
                  accountId: "acc-1",
                  balance: "10200",
                  highWaterMark: "10300",
                  crossPositionMargin: "500",
                  crossOrderMargin: "0",
                  isolatedPositionMargin: "0",
                  isolatedOrderMargin: "0",
                  label: "10K Evaluation",
                },
              },
            ],
          });
        }
        if (url.includes("daily-metrics")) {
          return okJson({ startingBalance: "10200", startingIsolatedPositionMargin: "0" });
        }
        if (url.includes("/positions")) {
          return okJson({
            data: [
              {
                positionId: "pos-1",
                asset: "BTC",
                base: "BTC",
                quote: "USDC",
                exchange: "hyperliquid",
                positionSide: "long",
                marginMode: "cross",
                leverage: "10",
                quantity: "0.1",
                entryPrice: "90000",
                markPrice: "91000",
                marginUsed: "900",
                status: "open",
              },
            ],
          });
        }
        if (url.includes("/orders")) return okJson({ data: [] });
        if (url.includes("/trades")) return okJson({ data: [] });
        return okJson({});
      }) as typeof fetch;

      const res = (await proprAccountTool.execute!(
        { action: "overview", forceRefresh: true },
        EXEC_OPTS,
      )) as any;

      assert.equal(res.kind, "propr_account");
      assert.equal(res.configured, true);
      assert.equal(res.selectedAccount.accountId, "acc-1");
      assert.equal(res.positions.length, 1);
      assert.equal(res.positions[0].asset, "BTC");
      assert.equal(typeof res.positions[0].dailyBreachPrice, "number");
      assert.equal(typeof res.positions[0].drawdownBreachPrice, "number");
      assert.ok(res.summaryVi.includes("PROPR"));
      assert.ok(res.summaryVi.includes("Daily Loss"));
    });
  });
});
