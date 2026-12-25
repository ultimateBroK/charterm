import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("terminal handles SSE drop gracefully and recovers in-place without reload", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  const api = await installMockApi(page, { failStream: true });
  // Use a continuous market so scheduled FX closures cannot mask a dropped stream.
  await page.goto("/?symbol=BTCUSD");
  await expect(page.locator("canvas").first()).toBeVisible();

  await page.getByRole("button", { name: /System Settings|Cài đặt hệ thống/i }).click();
  const feedStatus = page.locator('[data-slot="settings-data-quality-status"]');
  await expect(feedStatus).toBeVisible();
  await expect(feedStatus).toHaveAttribute("data-symbol", "BTCUSD");
  await expect(feedStatus).toHaveAttribute("data-status", /DISCONNECTED|FALLBACK|STALE/);

  // Verify stream abort triggers reconnect backoff cleanly without crashing the terminal
  await expect
    .poll(
      () => api.requests.filter((r) => r.includes("/api/desk/candle-stream")).length,
      { timeout: 6_000 },
    )
    .toBeGreaterThanOrEqual(2);
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  expect(api.unmocked).toEqual([]);
  expect(pageErrors).toEqual([]);

  const countBeforeRecovery = api.requests.filter((r) =>
    r.includes("/api/desk/candle-stream"),
  ).length;
  const streamResponsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/desk/candle-stream") && res.status() === 200,
    { timeout: 8_000 },
  );
  api.setFailStream(false);
  const streamResponse = await streamResponsePromise;
  expect(streamResponse.status()).toBe(200);
  expect(streamResponse.headers()["content-type"]).toContain("text/event-stream");

  // Confirm feed status in Settings recovers in-place to LIVE without page.reload()
  await expect(feedStatus).toHaveAttribute("data-status", "LIVE");
  await expect(feedStatus).toContainText(/Live|Trực tiếp/);
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  const countAfterRecovery = api.requests.filter((r) =>
    r.includes("/api/desk/candle-stream"),
  ).length;
  expect(countAfterRecovery).toBeGreaterThan(countBeforeRecovery);

  // Wait past EventSource's 3s reconnect timer to confirm the SSE stream stays open without error loops
  await page.waitForTimeout(3_500);
  expect(
    api.requests.filter((r) => r.includes("/api/desk/candle-stream")).length,
  ).toBe(countAfterRecovery);
  expect(api.unmocked).toEqual([]);
  expect(pageErrors).toEqual([]);
  api.close();
});
