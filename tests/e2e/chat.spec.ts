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

  // Choosing a command while streaming edits the draft without queueing it.
  await composer.fill("/smc");
  await expect(composer).toHaveAttribute("aria-activedescendant", /.+/);
  await composer.press("Enter");
  await expect(composer).toHaveValue("/smc ");
  await expect(page.locator('[data-slot="aui_composer-queue"]')).toHaveCount(0);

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

test("compact chat keeps the model readable and quick commands editable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem("charterm:locale", "vi");
    localStorage.setItem("charterm:settings", JSON.stringify({ locale: "vi", textScale: "large" }));
  });
  const api = await installMockApi(page);
  await page.goto("/chat");
  const composer = page.locator(".aui-composer-input");
  const model = page.locator('[data-slot="select-value"] span').filter({ hasText: "DeepSeek Flash" });
  await expect(model).toBeVisible();
  expect(await model.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: /Cấu trúc giá.*\/smc/ }).click();
  await expect(composer).toBeFocused();
  await expect(composer).toHaveValue("/smc XAUUSD");
  expect(api.getChatStats().requests).toBe(0);
  await page.route("**/api/chat", (route) => route.fulfill({
    status: 503,
    json: { error: { message: "Model temporarily unavailable" } },
  }));
  await composer.press("Enter");
  await expect(page.locator(".aui-message-error-root")).toHaveText("Model temporarily unavailable");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  api.close();
});

test("Escape dismisses commands before the mobile cockpit and the menu can reopen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem("charterm:settings", JSON.stringify({ textScale: "large" }));
  });
  const api = await installMockApi(page);
  await page.goto("/");
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.getByRole("button", { name: /Mở Thanh Ngữ Cảnh|Open Trading Cockpit/i }).first().click();
  const drawer = page.getByRole("dialog", { name: /Thanh Ngữ Cảnh Giao Dịch|Trading Cockpit/i });
  await drawer.getByTestId("cockpit-tab-chat").click();
  const panel = drawer.getByTestId("cockpit-chat-panel");
  const composer = panel.locator(".aui-composer-input");
  const model = panel.locator('[data-slot="select-value"] span').filter({ hasText: "DeepSeek Flash" });
  await expect(model).toBeVisible();
  expect(await model.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await composer.fill("/");
  await expect(composer).toHaveAttribute("aria-activedescendant", /.+/);
  await composer.press("Escape");
  await expect(composer).not.toHaveAttribute("aria-activedescendant");
  await expect(composer).toBeFocused();
  await composer.fill("");
  await composer.fill("/");
  await expect(composer).toHaveAttribute("aria-activedescendant", /.+/);
  await composer.press("Enter");
  await expect(composer).toHaveValue("/plan ");
  expect(api.getChatStats().requests).toBe(0);
  await composer.press("Escape");
  await expect(drawer).toBeHidden();
  api.close();
});

test("analysis widgets switch to the original Markdown table without sending another request", async ({ page }) => {
  const api = await installMockApi(page, {
    chatReplyPrefix: [
      "| Khung | Xu hướng | S / R Chính | Tín Hiệu PA |",
      "|---|---|---|---|",
      "| H4 | ↘ | 20 / 24 | Giảm |",
      "| M5 | — | Chưa lấy dữ liệu | Chưa xác nhận |",
      "",
      "",
    ].join("\n"),
  });
  await page.goto("/chat");
  // The thread list is only mounted at desktop widths. Wait for history hydration
  // before resizing so the initial thread switch cannot clear the test draft.
  await expect(page.locator('[data-slot="aui_thread-list-empty-yet"]')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 680 });
  const composer = page.locator(".aui-composer-input");
  await composer.fill("Compare H4 and M5");
  await expect(composer).toHaveValue("Compare H4 and M5");
  await composer.press("Enter");
  const frames = page.locator('[data-slot="analysis-widget"][data-kind="frames"]');
  await expect(frames).toContainText("Chưa xác nhận");
  expect(await frames.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await frames.getByRole("button").click();
  await expect(frames.getByRole("table")).toContainText("20 / 24");
  await frames.getByRole("button").click();
  await expect(frames.getByRole("table")).toHaveCount(0);
  expect(api.getChatStats().requests).toBe(1);
  api.close();
});
