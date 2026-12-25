import { expect, test, type Locator } from "@playwright/test";
import { installMockApi } from "./fixtures/mock-api";

async function expectTextFits(container: Locator) {
  await expect.poll(() => container.evaluate((root) =>
    [...root.querySelectorAll("button, span, p, h3, [role=tablist]")]
      .filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 2)
      .map((el) => el.textContent?.trim()).filter(Boolean)
  )).toEqual([]);
}

test("chart settings fit a narrow phone with large type and keep configuration next to its switch", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const api = await installMockApi(page);
  try {
    await page.addInitScript(() => {
      localStorage.setItem("charterm:locale", "vi");
      localStorage.setItem("charterm:settings", JSON.stringify({ textScale: "large", locale: "vi" }));
    });
    await page.goto("/");
    await page.locator("canvas").first().waitFor();
    await page.getByRole("button", { name: /^Cài đặt biểu đồ/i }).first().click();
    const drawer = page.locator('[data-chart-settings-door="right"]');
    const tabs = drawer.getByRole("tab");
    await expect(tabs).toHaveCount(4);
    await tabs.nth(1).click();
    await expect(drawer.getByRole("switch")).toHaveCount(7);
    const config = drawer.getByTestId("settings-config-ind-kz");
    const row = drawer.getByRole("listitem").filter({ has: page.getByTestId("settings-config-ind-kz") });
    await expect(row).toContainText(/Tự ẩn trên H1/i);
    const toggle = row.getByRole("switch");
    const checked = await toggle.isChecked();
    await toggle.click();
    await expect(toggle).toBeChecked({ checked: !checked });
    await config.click();
    const form = row.getByTestId("settings-config-drawer-kz");
    await form.getByRole("button", { name: "Hiển thị", exact: true }).click();
    await expectTextFits(drawer);
    await config.click();
    await expect(form).toBeHidden();
    await expect(toggle).toBeChecked({ checked: !checked });
    await drawer.getByTestId("settings-config-ind-trend_signals").click();
    await expect(drawer.getByTestId("settings-config-drawer-trend_signals")).toBeVisible();
    await expectTextFits(drawer);
    await tabs.nth(2).click();
    const news = drawer.getByRole("switch", { name: "Tin kinh tế" });
    await news.click();
    await expect(drawer.getByRole("button", { name: "Cao", exact: true })).toBeDisabled();
    await drawer.getByRole("button", { name: "Gọn", exact: true }).click();
    await expect(drawer.getByRole("button", { name: "Gọn", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expectTextFits(drawer);
    await tabs.nth(3).click();
    await expect(drawer.getByRole("switch", { name: "Lưới biểu đồ" })).toBeVisible();
    await expectTextFits(drawer);
    await drawer.getByRole("button", { name: "Hoàn tất" }).click();
    await expect(drawer).toBeHidden();
  } finally {
    api.close();
  }
});

test("settings search handles Escape, keyboard selection and navigation across all sections", async ({ page }) => {
  const api = await installMockApi(page);
  try {
    await page.goto("/");
    await page.locator("canvas").first().waitFor();
    await page.getByRole("button", { name: /System Settings|Cài đặt hệ thống/i }).click();
    const drawer = page.locator('[data-settings-door="right"]');
    await expect(drawer.getByTestId("settings-command-deck")).toBeVisible();
    await page.keyboard.press("/");
    const search = drawer.getByRole("combobox").first();
    await expect(search).toBeFocused();
    await search.fill("mt5");
    await search.press("ArrowDown");
    await expect(search).toHaveAttribute("aria-activedescendant", /-1$/);
    await search.press("Escape");
    await expect(search).toHaveValue("");
    await expect(drawer.getByRole("listbox")).toBeHidden();
    await search.fill("kokoro");
    await search.press("Enter");
    await expect(drawer.getByTestId("trading-sound-settings")).toBeVisible();
    for (const [key, id] of ["desk-datasource", "ai-provider", "audio-mt5", "mt5-mcp", "telegram-bot"].entries()) {
      await page.keyboard.press(String(key + 1));
      await expect(drawer.locator(`[data-setting-section="${id}"]`)).toBeVisible();
    }
    await search.fill("co chu");
    await drawer.getByRole("option").first().click();
    const scale = drawer.locator('[data-setting-section="desk-text-scale"]');
    await expect(scale).toBeInViewport();
    await scale.getByRole("radio").last().click();
    await expect(scale.getByRole("radio").last()).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  } finally {
    api.close();
  }
});

test("audio event controls, WAV import and Telegram tabs stay accessible at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const api = await installMockApi(page);
  try {
    await page.addInitScript(() => {
      localStorage.setItem("charterm:locale", "vi");
      localStorage.setItem("charterm:settings", JSON.stringify({
        textScale: "large", locale: "vi", tradingSounds: { voiceAfterSound: true },
      }));
    });
    await page.goto("/");
    await page.locator("canvas").first().waitFor();
    await page.getByRole("button", { name: /Cài đặt hệ thống/i }).click();
    const drawer = page.locator('[data-settings-door="right"]');
    const nav = drawer.getByRole("navigation");
    await nav.getByRole("button", { name: "Audio" }).click();
    const audio = drawer.getByTestId("trading-sound-settings");
    await expect(audio.getByText("Nghe thử theo loại lệnh")).toBeVisible();
    await audio.getByRole("button", { name: /Tùy chỉnh 8 sự kiện/ }).click();
    await expect(audio.getByText("Chạm Take Profit")).toBeVisible();
    await audio.getByRole("button", { name: /Import file/ }).click();
    await expect(audio.getByRole("button", { name: "Import .wav", exact: true })).toBeVisible();
    await expectTextFits(audio);
    await nav.getByRole("button", { name: "Bot" }).click();
    const bot = drawer.locator('[data-setting-section="telegram-bot"]');
    await expect(bot.getByRole("tab")).toHaveCount(2);
    await expectTextFits(bot);
    await bot.getByRole("tab", { name: "Thông báo" }).click();
    await expect(bot.getByRole("tab", { name: "Thông báo" })).toHaveAttribute("aria-selected", "true");
    await expectTextFits(bot);
  } finally {
    api.close();
  }
});

test("MT5 stays idle until explicitly enabled and stops again when disabled", async ({ page }) => {
  const api = await installMockApi(page, { mt5Enabled: false });
  const writes: boolean[] = [];
  await page.route("**/api/mt5/config", async (route) => {
    if (route.request().method() === "POST") writes.push(route.request().postDataJSON().enabled);
    await route.fulfill({
      json: { ok: true, enabled: writes.at(-1) ?? false, mcpEndpoint: "http://127.0.0.1:22345/mcp" },
    });
  });
  const probes = () => api.requests.filter((r) => /^GET \/api\/mt5\/(account|events|price)/.test(r));
  try {
    await page.goto("/");
    await page.locator("canvas").first().waitFor();
    await page.getByRole("button", { name: /System Settings|Cài đặt hệ thống/i }).click();
    const drawer = page.locator('[data-settings-door="right"]');
    await expect(drawer.getByTestId("settings-command-deck")).toBeVisible();
    await page.keyboard.press("4");
    const toggle = drawer.locator('[data-setting-section="mt5-mcp"]').getByRole("switch").first();
    await expect(toggle).toBeVisible();
    await expect(toggle).not.toBeChecked();
    expect(probes()).toEqual([]);
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect.poll(() => probes().some((r) => r.includes("/account"))).toBe(true);
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect(writes).toEqual([true, false]);
    const stopped = probes().length;
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+3");
    await expect(page).toHaveURL(/\/portfolio$/);
    await page.waitForTimeout(2300);
    expect(probes()).toHaveLength(stopped);
  } finally {
    api.close();
  }
});
