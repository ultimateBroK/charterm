import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("terminal handles SSE drop gracefully and recovers on reload", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  const failedApi = await installMockApi(page, { failStream: true });
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();
  // Verify stream abort triggers reconnect backoff cleanly without crashing the terminal
  await expect
    .poll(
      () => failedApi.requests.filter((r) => r.includes("/api/desk/candle-stream")).length,
      { timeout: 6_000 },
    )
    .toBeGreaterThanOrEqual(2);
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  expect(failedApi.unmocked).toEqual([]);
  expect(pageErrors).toEqual([]);

  await page.unroute("**/api/**");
  const recoveredApi = await installMockApi(page, { failStream: false });
  let reloaded = false;
  page.once("domcontentloaded", () => {
    reloaded = true;
  });
  const streamResponsePromise = page.waitForResponse(
    (res) => reloaded && res.url().includes("/api/desk/candle-stream"),
  );
  await page.reload();
  const streamResponse = await streamResponsePromise;
  expect(streamResponse.status()).toBe(200);
  expect(streamResponse.headers()["content-type"]).toContain("text/event-stream");
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  // Wait past EventSource's 3s reconnect timer to confirm the SSE stream stays open without error loops
  await page.waitForTimeout(3_500);
  expect(
    recoveredApi.requests.filter((r) => r.includes("/api/desk/candle-stream")),
  ).toHaveLength(1);
  expect(recoveredApi.unmocked).toEqual([]);
  expect(pageErrors).toEqual([]);
  recoveredApi.close();
  failedApi.close();
});
