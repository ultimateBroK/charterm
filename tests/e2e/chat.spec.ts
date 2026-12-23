import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("chat hub renders composer, accepts prompt input, and submits without page crash", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);
  const threadsLoaded = page.waitForResponse(
    (res) =>
      res.url().includes("/api/storage") &&
      res.url().includes("charterm%3Athreads"),
  );
  await page.goto("/chat");
  await threadsLoaded;
  // Wait for assistant-ui's remote thread list runtime to finish mounting the active thread
  await page.waitForTimeout(100);

  const composer = page.locator("textarea, [contenteditable='true']").first();
  await expect(composer).toBeVisible();
  await composer.fill("Summarize XAUUSD H1 structure");
  await expect(composer).toHaveValue(/XAUUSD/);

  const chatReqPromise = page.waitForRequest((req) =>
    req.url().includes("/api/chat") && req.method() === "POST",
  );
  await composer.press("Enter");
  const chatReq = await chatReqPromise;
  expect(chatReq.method()).toBe("POST");

  await expect(page.locator("body")).toContainText("Fixture reply.");
  await expect(page.locator("body")).not.toContainText("Something went wrong");

  expect(api.unmocked).toEqual([]);
  expect(errors).toEqual([]);
  api.close();
});
