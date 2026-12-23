import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("macro hub loads sessions UTC+7 and stale calendar fallback", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page, { calendarStale: true });
  await page.goto("/macro");
  await expect(page.locator("body")).toContainText(/UTC\+7|London|New York/i);
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  await page.goto("/macro?tab=calendar");
  await expect(page.locator("body")).toContainText(/US CPI|Calendar|Lịch/i);
  await expect(page.locator("body")).toContainText(
    /Source offline|showing last successful fetch|Nguồn ngoại tuyến/i,
  );
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
