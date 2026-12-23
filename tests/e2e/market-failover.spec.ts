import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("terminal handles SSE drop gracefully and recovers on reload", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  const failedApi = await installMockApi(page, { failStream: true });
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect
    .poll(() => failedApi.requests.some((r) => r.includes("/api/desk/candle-stream")))
    .toBe(true);
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  expect(failedApi.unmocked).toEqual([]);

  await page.unroute("**/api/**");
  const recoveredApi = await installMockApi(page, { failStream: false });
  const streamResponsePromise = page.waitForResponse((res) =>
    res.url().includes("/api/desk/candle-stream"),
  );
  await page.reload();
  const streamResponse = await streamResponsePromise;
  expect(streamResponse.status()).toBe(200);
  expect(streamResponse.headers()["content-type"]).toContain("text/event-stream");
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  expect(recoveredApi.unmocked).toEqual([]);
  expect(pageErrors).toEqual([]);
});
