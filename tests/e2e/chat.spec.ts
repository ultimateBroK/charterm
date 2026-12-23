import { expect, test } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

test("chat hub supports slow-stream stop, message queue pause, and retry without errors", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  const api = await installMockApi(page, {
    slowChatStream: true,
    chatReplyPrefix: "[E2E] ",
  });
  await page.goto("/chat");
  // Wait for assistant-ui's remote thread list runtime to finish loading threads (s.threads.isLoading === false)
  await expect(page.locator('[data-slot="aui_thread-list-empty-yet"]')).toBeVisible();

  const composer = page.locator("textarea, [contenteditable='true']").first();
  await expect(composer).toBeVisible();
  await composer.fill("Summarize XAUUSD H1 structure");
  await expect(composer).toHaveValue(/XAUUSD/);

  const firstReqPromise = page.waitForRequest(
    (req) => req.url().includes("/api/chat") && req.method() === "POST",
  );
  await composer.press("Enter");
  const firstReq = await firstReqPromise;
  expect(firstReq.method()).toBe("POST");

  const stopBtn = page.locator('button[data-slot="prompt-submit"][data-mode="stop"]');
  await expect(stopBtn).toBeVisible();
  await expect(page.locator("body")).toContainText("[E2E] Streaming chunk 1");

  // Queue a follow-up prompt while the assistant is streaming
  await composer.fill("Queued follow-up check");
  await composer.press("Enter");
  const queueBox = page.locator('[data-slot="aui_composer-queue"]');
  await expect(queueBox).toBeVisible();
  await expect(queueBox).toContainText("Queued follow-up check");

  // Stop mid-stream and confirm request cancellation pauses queue auto-drain
  await stopBtn.click();
  await expect(stopBtn).toBeHidden();
  await expect(
    queueBox.getByRole("button", { name: /Tiếp tục gửi|Resume sending/i }),
  ).toBeVisible();
  await expect.poll(() => api.getChatStats().aborted, { timeout: 5_000 }).toBeGreaterThanOrEqual(1);
  expect(api.getChatStats().requests).toBe(1);

  // Retry (regenerate) with normal fast stream and verify complete reply renders cleanly
  api.setSlowChatStream(false);
  const reloadBtn = page.getByRole("button", { name: /Tạo lại|Regenerate/i }).last();
  await expect(reloadBtn).toBeVisible();
  const retryReqPromise = page.waitForRequest(
    (req) => req.url().includes("/api/chat") && req.method() === "POST",
  );
  await reloadBtn.click();
  await retryReqPromise;

  await expect(page.locator("body")).toContainText("[E2E] Fixture reply.");
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  // Queue remains parked/paused until explicitly resumed or removed
  await expect(queueBox).toContainText("Queued follow-up check");
  expect(api.getChatStats().requests).toBe(2);

  expect(api.unmocked).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  api.close();
});
