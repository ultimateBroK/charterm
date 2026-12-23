import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("chat hub renders composer, accepts prompt input, and submits without page crash", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const api = await installMockApi(page);
  await page.goto("/chat");
  // Wait for assistant-ui's remote thread list runtime to finish loading threads (s.threads.isLoading === false)
  await expect(page.locator('[data-slot="aui_thread-list-empty-yet"]')).toBeVisible();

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
