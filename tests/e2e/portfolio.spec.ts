import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("portfolio hub loads account, backtest/journal, and shadow tabs without error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);
  for (const url of ["/portfolio", "/portfolio?tab=backtest", "/portfolio?tab=shadow"]) {
    const riskGuardRes = page.waitForResponse((res) =>
      res.url().includes("/api/mt5/risk-guard"),
    );
    await page.goto(url);
    await riskGuardRes;
    await expect(page.locator("body")).not.toContainText("Something went wrong");
  }

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
