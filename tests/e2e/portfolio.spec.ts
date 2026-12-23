import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

const BASE_ACCOUNT = {
  login: 778899,
  name: "E2E Risk Guard Account",
  broker: "Custom Prop Desk",
  server: "E2E-Demo",
  currency: "USD",
  leverage: 100,
  balance: 100_000,
  equity: 100_000,
  margin: 0,
  freeMargin: 100_000,
  marginLevel: 0,
  floatingProfit: 0,
  initialBalance: 100_000,
  dailyStartingEquity: 100_000,
  isLive: true,
  lastUpdated: new Date().toISOString(),
};

const RISK_GUARD_CONFIG = {
  preset: "custom",
  firm: "custom",
  phase: "phase1",
  presetName: "E2E Custom 4/8",
  initialBalance: 100_000,
  maxDailyLossPercent: 4,
  maxTotalLossPercent: 8,
  profitTargetPercent: 10,
  minTradingDays: 4,
  oneRAmount: 500,
  drawdownType: "static",
};

test("portfolio hub loads account, backtest/journal, shadow, and risk guard states without error", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);

  const riskGuardRes = page.waitForResponse((res) =>
    res.url().includes("/api/mt5/risk-guard"),
  );
  await page.goto("/portfolio");
  await riskGuardRes;
  await expect(
    page.getByRole("heading", { name: /Live Guard & Form|Session Edge/i }).first(),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  await page.goto("/portfolio?tab=backtest");
  await expect(page.getByText(/ENTRY → EXIT|TIME \(UTC\+7\)|By day/i).first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  await page.goto("/portfolio?tab=shadow");
  await expect(
    page
      .getByRole("heading", { name: /Actual vs Shadow|Per-Trade Shadow Divergence/i })
      .first(),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  // Risk Guard tab: verify numeric limits from fixture and warning/breach state transitions
  api.setMt5Account(BASE_ACCOUNT);
  api.setRiskGuardConfig(RISK_GUARD_CONFIG);
  const rulesRiskGuardRes = page.waitForResponse(
    (res) => res.url().includes("/api/mt5/risk-guard") && res.url().includes("778899"),
  );
  await page.goto("/portfolio?tab=rules");
  await rulesRiskGuardRes;

  await expect(page.locator("body")).toContainText(/-4%/);
  await expect(page.locator("body")).toContainText(/-8%/);
  await expect(page.locator("body")).toContainText(/\$96[,.]000/);
  await expect(page.locator("body")).toContainText(/\$92[,.]000/);
  await expect(page.locator("body")).toContainText(/AN TOÀN|SAFE/i);

  const refreshBtn = page.getByRole("button", { name: /Làm mới|Refresh/i }).first();

  // Drop equity to $97,800 -> $1,800 / $4,000 daily buffer left (45% <= 60%) -> WARNING
  api.setMt5Account({ ...BASE_ACCOUNT, balance: 97_800, equity: 97_800, freeMargin: 97_800 });
  const warnRes = page.waitForResponse((res) => res.url().includes("/api/mt5/account"));
  await refreshBtn.click();
  await warnRes;
  await expect(page.locator("body")).toContainText(/CẢNH BÁO|WARNING/i);

  // Drop equity to $95,500 -> below $96,000 daily breach floor -> BREACHED
  api.setMt5Account({ ...BASE_ACCOUNT, balance: 95_500, equity: 95_500, freeMargin: 95_500 });
  const breachRes = page.waitForResponse((res) => res.url().includes("/api/mt5/account"));
  await refreshBtn.click();
  await breachRes;
  await expect(page.locator("body")).toContainText(/VI PHẠM|BREACHED/i);
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
