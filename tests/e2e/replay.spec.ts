import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("bar replay steps cleanly without leaking future candle timestamps", async ({ page }) => {
  const api = await installMockApi(page);
  const totalBars = api.candles.length;
  const futureCutoff = api.candles[totalBars - 1]!.time;
  const expectedStartBar = Math.max(1, totalBars - 60) + 1;

  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();

  const replayToggle = page.getByRole("button", { name: /Vela Bar Replay/i });
  await expect(replayToggle).toBeVisible();
  await replayToggle.click();
  await expect(replayToggle).toHaveAttribute("aria-pressed", "true");

  const toolbar = page.getByTestId("replay-toolbar");
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByTitle(new RegExp(`^${expectedStartBar} / ${totalBars} (nến|bars)$`))).toBeVisible();
  await expect(page.locator("body")).not.toContainText(String(futureCutoff));

  const stepForward = page.getByRole("button", { name: /Tua tới 1 nến|Step Forward/i });
  const stepBack = page.getByRole("button", { name: /Tua lùi 1 nến|Step Back/i });
  await stepForward.click();
  await expect(toolbar.getByTitle(new RegExp(`^${expectedStartBar + 1} / ${totalBars} (nến|bars)$`))).toBeVisible();
  await stepBack.click();
  await expect(toolbar.getByTitle(new RegExp(`^${expectedStartBar} / ${totalBars} (nến|bars)$`))).toBeVisible();
  await expect(page.locator("body")).not.toContainText(String(futureCutoff));

  const exitReplay = page.getByRole("button", { name: /Thoát chế độ Replay|Exit Replay mode/i });
  await exitReplay.click();
  await expect(toolbar).toBeHidden();
  await expect(replayToggle).toHaveAttribute("aria-pressed", "false");
  expect(api.unmocked).toEqual([]);
});
