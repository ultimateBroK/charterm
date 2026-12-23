import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("portfolio hub loads account, backtest/journal, and shadow tabs without error", async ({ page }) => {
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

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
