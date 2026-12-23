import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

function formatUtc7Parts(unixSec: number): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(unixSec * 1000));
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${pick("year")}-${pick("month")}-${pick("day")}`,
    time: `${pick("hour")}:${pick("minute")}`,
  };
}

test("bar replay steps cleanly without leaking future candle timestamps", async ({ page }) => {
  const api = await installMockApi(page);
  const totalBars = api.candles.length;
  const startCursorIndex = Math.max(1, totalBars - 60);
  const expectedStartBar = startCursorIndex + 1;
  expect(expectedStartBar).toBeLessThan(totalBars);

  const startParts = formatUtc7Parts(api.candles[startCursorIndex]!.time);
  const nextParts = formatUtc7Parts(api.candles[startCursorIndex + 1]!.time);
  const cutoffCandle = api.candles[totalBars - 1]!;
  const cutoffParts = formatUtc7Parts(cutoffCandle.time);
  const futureCutoff = cutoffCandle.time;

  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();

  const replayToggle = page.getByRole("button", { name: /Vela Bar Replay/i });
  await expect(replayToggle).toBeVisible();
  await replayToggle.click();
  await expect(replayToggle).toHaveAttribute("aria-pressed", "true");

  const toolbar = page.getByTestId("replay-toolbar");
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByTitle(new RegExp(`^${expectedStartBar} / ${totalBars} (nến|bars)$`))).toBeVisible();
  await expect(toolbar.getByTitle(`${startParts.date} ${startParts.time}`)).toBeVisible();
  await expect(toolbar).not.toContainText(cutoffParts.date.slice(5));
  await expect(toolbar).not.toContainText(cutoffParts.time);
  await expect(page.locator("body")).not.toContainText(String(futureCutoff));

  const stepForward = page.getByRole("button", { name: /Tua tới 1 nến|Step Forward/i });
  const stepBack = page.getByRole("button", { name: /Tua lùi 1 nến|Step Back/i });
  await stepForward.click();
  await expect(toolbar.getByTitle(new RegExp(`^${expectedStartBar + 1} / ${totalBars} (nến|bars)$`))).toBeVisible();
  await expect(toolbar.getByTitle(`${nextParts.date} ${nextParts.time}`)).toBeVisible();
  await stepBack.click();
  await expect(toolbar.getByTitle(new RegExp(`^${expectedStartBar} / ${totalBars} (nến|bars)$`))).toBeVisible();
  await expect(toolbar.getByTitle(`${startParts.date} ${startParts.time}`)).toBeVisible();
  await expect(toolbar).not.toContainText(cutoffParts.date.slice(5));
  await expect(page.locator("body")).not.toContainText(String(futureCutoff));

  const exitReplay = page.getByRole("button", { name: /Thoát chế độ Replay|Exit Replay mode/i });
  await exitReplay.click();
  await expect(toolbar).toBeHidden();
  await expect(replayToggle).toHaveAttribute("aria-pressed", "false");
  expect(api.unmocked).toEqual([]);
});
